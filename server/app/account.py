# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Accounts. A visitor gets a person of their own at their first evolution; an account adds an address and a password."""

import hashlib
import hmac
import secrets
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, Response
from pydantic import BaseModel, Field
from pydantic.networks import validate_email
from pydantic_core import PydanticCustomError
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import database
from .models import Asking, Choice, Draft, Evolution, Invitation, Kept, Person, Photo, SignIn
from .refusals import refuse
from .settings import settings

router = APIRouter(prefix="/api/account", tags=["account"])
Database = Annotated[Session, Depends(database)]
COOKIE = "imogene"
LASTS = timedelta(days=180)
TRIES, WINDOW = 8, 600  # failed sign-ins for one address, in seconds
_failed: dict[str, list[float]] = defaultdict(list)


# ---- passwords


def _digest(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(password.encode(), salt=salt, n=2**15, r=8, p=1, maxmem=2**26)


def hide(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"{salt.hex()}:{_digest(password, salt).hex()}"


_NOBODY = hide(secrets.token_hex())


def matches(password: str, hidden: str | None) -> bool:
    # an unknown address takes as long as a wrong password, so that it cannot be told apart
    salt, digest = (hidden or _NOBODY).split(":")
    return hmac.compare_digest(_digest(password, bytes.fromhex(salt)), bytes.fromhex(digest)) and hidden is not None


# ---- who is asking


def _token(cookie: str) -> str:
    return hashlib.sha256(cookie.encode()).hexdigest()


def visitor(db: Database, imogene: Annotated[str | None, Cookie()] = None) -> Person | None:
    if not imogene:
        return None
    found = db.get(SignIn, _token(imogene))
    if found is None or found.person.suspended or found.created < datetime.now(timezone.utc) - LASTS:
        return None
    return found.person


Visitor = Annotated[Person | None, Depends(visitor)]


def admitted(person: Visitor) -> None:
    """While Imogene is by invitation, only someone who was let in goes further."""
    if settings.invited_only and person is None:
        raise refuse(401, "invitation_needed")


Admitted = Depends(admitted)


def known(person: Visitor) -> Person:
    if person is None:
        raise refuse(401, "unknown")
    return person


Known = Annotated[Person, Depends(known)]


def member(person: Known) -> Person:
    if person.email is None:
        raise refuse(403, "account_needed")
    return person


Member = Annotated[Person, Depends(member)]


def admin(person: Known) -> None:
    if not person.admin:
        raise refuse(403, "admin_only")


Admin = Depends(admin)


def remember(db: Session, person: Person, response: Response) -> None:
    cookie = secrets.token_urlsafe(32)
    db.add(SignIn(token=_token(cookie), person_id=person.id))
    response.set_cookie(
        COOKIE, cookie, max_age=int(LASTS.total_seconds()), httponly=True, samesite="lax", secure=settings.secure_cookies
    )


def welcome(db: Database, person: Visitor, response: Response) -> Person:
    """The person asking, or a new visitor."""
    if person is None:
        person = Person()
        db.add(person)
        db.flush()
        remember(db, person, response)
    return person


Welcome = Annotated[Person, Depends(welcome)]


# ---- the account itself


class Credentials(BaseModel):
    email: str = Field(max_length=320)
    password: str = Field(max_length=200)


def _address(email: str) -> str:
    try:
        return validate_email(email.strip())[1].lower()
    except PydanticCustomError:
        raise refuse(422, "email_wrong") from None


class Named(BaseModel):
    name: str = Field("", max_length=60)


class Newcomer(Credentials, Named):
    pass


def _name(given: str) -> str:
    if not (name := given.strip()):
        raise refuse(422, "name_missing")
    return name


class Me(BaseModel):
    email: str | None = None
    name: str = ""
    admitted: bool = True
    admin: bool = False
    words: bool = False  # whether images can be described in words


def _me(person: Person) -> Me:
    return Me(words=bool(settings.anthropic_api_key), email=person.email, name=person.name, admin=person.admin)


@router.get("")
def me(person: Visitor) -> Me:
    return _me(person) if person else Me(admitted=not settings.invited_only, words=bool(settings.anthropic_api_key))


@router.post("", status_code=201)
def open_account(who: Newcomer, db: Database, person: Visitor, response: Response) -> Me:
    name = _name(who.name)
    email = _address(who.email)
    if len(who.password) < 10:
        raise refuse(422, "password_short")
    if person is None or person.email is not None:
        if settings.invited_only:
            raise refuse(401, "invitation_needed")
        person = Person()
        db.add(person)
    person.name, person.email, person.password = name, email, hide(who.password)
    try:
        db.flush()
    except IntegrityError:
        raise refuse(409, "email_taken") from None
    remember(db, person, response)
    db.commit()
    return _me(person)


@router.patch("", dependencies=[Admitted])
def rename(who: Named, db: Database, person: Member) -> Me:
    person.name = _name(who.name)
    db.commit()
    return _me(person)


def invite(db: Session, note: str) -> str:
    code = secrets.token_urlsafe(16)
    db.add(Invitation(code=_token(code), note=note))
    db.commit()
    return code


class Code(BaseModel):
    code: str = Field(max_length=100)


@router.post("/invitation")
def accept(c: Code, db: Database, person: Visitor, response: Response) -> Me:
    if person is None:  # someone already in keeps what they have, and the invitation stays free
        found = db.get(Invitation, _token(c.code), with_for_update=True)
        if found is None:
            raise refuse(404, "invitation_unknown")
        if found.person and found.person.email:
            raise refuse(409, "invitation_used")
        if found.person is None:
            found.person = Person()
            db.add(found.person)
            db.flush()
        person = found.person
        remember(db, person, response)
        db.commit()
    return _me(person)


@router.post("/sign-in")
def sign_in(who: Credentials, db: Database, guest: Visitor, response: Response) -> Me:
    email, now = _address(who.email), time.monotonic()
    _failed[email] = [t for t in _failed[email] if now - t < WINDOW]
    if len(_failed[email]) >= TRIES:
        raise refuse(429, "too_many_tries")
    person = db.scalar(select(Person).where(Person.email == email))
    if not matches(who.password, person.password if person else None):
        _failed[email].append(now)
        raise refuse(401, "wrong_password")
    del _failed[email]
    assert person
    if person.suspended:
        raise refuse(403, "suspended")
    if guest and guest.email is None:
        _bring(db, guest.id, person.id)
    remember(db, person, response)
    db.commit()
    return _me(person)


def _bring(db: Session, guest: UUID, person: UUID) -> None:
    """What someone made before signing in comes with them."""
    for table in (Evolution, Photo, Asking, Choice, Kept, Draft, Invitation):
        db.query(table).filter(table.person_id == guest).update({"person_id": person})
    db.execute(delete(Person).where(Person.id == guest))


@router.post("/sign-out", status_code=204)
def sign_out(db: Database, response: Response, imogene: Annotated[str | None, Cookie()] = None) -> None:
    if imogene:
        db.execute(delete(SignIn).where(SignIn.token == _token(imogene)))
        db.commit()
    response.delete_cookie(COOKIE)
