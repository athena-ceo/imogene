# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Accounts. A visitor gets a person of their own at their first evolution; an account adds an address and a password."""

import hashlib
import hmac
import secrets
import time
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, Header, Response
from pydantic import BaseModel, Field
from pydantic.networks import validate_email
from pydantic_core import PydanticCustomError
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .db import database
from .models import Asking, Beta, Choice, Draft, Evolution, Invitation, Kept, NewPassword, Person, Photo, SignIn, Symbiont
from .refusals import refuse
from .settings import settings

router = APIRouter(prefix="/api/account", tags=["account"])
Database = Annotated[Session, Depends(database)]
COOKIE = "imogene"
LASTS = timedelta(days=180)
LINK_LASTS = timedelta(days=1)


class Often:
    """What may happen only so many times in so many seconds, to an address. It is remembered here, and nowhere for long."""

    def __init__(self, times: int, seconds: int) -> None:
        self.times, self.seconds = times, seconds
        self._seen: dict[str, list[float]] = defaultdict(list)

    def check(self, who: str) -> None:
        now = time.monotonic()
        for key in [k for k, seen in self._seen.items() if now - seen[-1] >= self.seconds]:
            del self._seen[key]
        if len([t for t in self._seen.get(who, ()) if now - t < self.seconds]) >= self.times:
            raise refuse(429, "too_many_tries")

    def add(self, who: str) -> None:
        self._seen[who].append(time.monotonic())

    def clear(self, who: str) -> None:
        self._seen.pop(who, None)


failed = Often(8, 600)  # wrong passwords, for an e-mail address
opened = Often(5, 600)  # accounts opened in the beta, from one place on the network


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


def prove(email: str, password: str, person: Person | None) -> bool:
    """Whether this is their password. Too many wrong ones for an address, and it can wait."""
    failed.check(email)
    if not matches(password, person.password if person else None):
        failed.add(email)
        return False
    failed.clear(email)
    return True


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


def _password(given: str) -> str:
    if len(given) < 8:
        raise refuse(422, "password_short")
    return hide(given)


def _address(email: str) -> str:
    try:
        return validate_email(email.strip())[1].lower()
    except PydanticCustomError:
        raise refuse(422, "email_wrong") from None


class Named(BaseModel):
    name: str = Field("", max_length=60)


class Newcomer(Credentials, Named):
    trap: str = Field("", max_length=200)  # nobody sees this field: only a program fills it in


def _name(given: str) -> str:
    if not (name := given.strip()):
        raise refuse(422, "name_missing")
    return name


Door = Literal["open", "full", "closed"]


class Me(BaseModel):
    email: str | None = None
    name: str = ""
    admitted: bool = True
    admin: bool = False
    words: bool = False  # whether images can be described in words
    door: Door = "open"  # whether anyone may open an account: full when every place of the beta is taken
    contact: str = ""


def places_left(db: Session, beta: Beta) -> int:
    taken = db.scalar(select(func.count()).select_from(Person).where(Person.beta)) or 0
    return max(0, beta.places - taken)


def the_beta(db: Session, change: bool = False) -> Beta:
    return db.get_one(Beta, 1, with_for_update=change)


def _door(db: Session, change: bool = False) -> Door:
    if not settings.invited_only:
        return "open"
    beta = the_beta(db, change)
    return "closed" if not beta.on else "open" if places_left(db, beta) else "full"


def _me(db: Session, person: Person | None) -> Me:
    known = {"email": person.email, "name": person.name, "admin": person.admin} if person else {"admitted": not settings.invited_only}
    return Me(**known, words=bool(settings.anthropic_api_key), door=_door(db), contact=settings.contact)


@router.get("")
def me(db: Database, person: Visitor) -> Me:
    return _me(db, person)


@router.post("", status_code=201)
def open_account(
    who: Newcomer, db: Database, person: Visitor, response: Response, x_real_ip: Annotated[str | None, Header()] = None
) -> Me:
    if who.trap:
        raise refuse(400, "unexpected")
    name = _name(who.name)
    email = _address(who.email)
    password = _password(who.password)
    newcomer = person is None or person.email is not None  # and not someone who was let in, or has begun
    if newcomer:
        door = _door(db, change=True)  # one at a time, so that the last place is taken once
        if door != "open":
            raise refuse(401, "beta_full" if door == "full" else "invitation_needed")
        if x_real_ip:
            opened.check(x_real_ip)
        person = Person(beta=settings.invited_only)
        db.add(person)
    person.name, person.email, person.password = name, email, password
    try:
        db.flush()
    except IntegrityError:
        raise refuse(409, "email_taken") from None
    remember(db, person, response)
    db.commit()
    if newcomer and x_real_ip:
        opened.add(x_real_ip)
    return _me(db, person)


@router.patch("", dependencies=[Admitted])
def rename(who: Named, db: Database, person: Member) -> Me:
    person.name = _name(who.name)
    db.commit()
    return _me(db, person)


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
    return _me(db, person)


@router.post("/sign-in")
def sign_in(who: Credentials, db: Database, guest: Visitor, response: Response) -> Me:
    email = _address(who.email)
    person = db.scalar(select(Person).where(Person.email == email))
    if not prove(email, who.password, person):
        raise refuse(401, "wrong_password")
    assert person
    return _come_back(db, person, guest, response)


def _come_back(db: Session, person: Person, guest: Person | None, response: Response) -> Me:
    if person.suspended:
        raise refuse(403, "suspended")
    if guest and guest.email is None:
        _bring(db, guest.id, person.id)
    remember(db, person, response)
    db.commit()
    return _me(db, person)


# ---- a lost password: whoever looks after the people makes a link, and sends it


def new_password_link(db: Session, person: Person) -> str:
    code = secrets.token_urlsafe(16)
    db.execute(delete(NewPassword).where(NewPassword.person_id == person.id))
    db.add(NewPassword(code=_token(code), person_id=person.id))
    db.commit()
    return code


def _link(db: Session, code: str) -> NewPassword:
    found = db.get(NewPassword, _token(code), with_for_update=True)
    if found is None or found.created < datetime.now(timezone.utc) - LINK_LASTS:
        raise refuse(404, "link_unknown")
    return found


class Whose(BaseModel):
    email: str


@router.post("/new-password/whose")
def whose(c: Code, db: Database) -> Whose:
    return Whose(email=_link(db, c.code).person.email or "")


class Chosen(Code):
    password: str = Field(max_length=200)


@router.post("/new-password")
def choose_password(c: Chosen, db: Database, guest: Visitor, response: Response) -> Me:
    link = _link(db, c.code)
    person = link.person
    if person.suspended:
        raise refuse(403, "suspended")
    person.password = _password(c.password)
    db.delete(link)
    db.execute(delete(SignIn).where(SignIn.person_id == person.id))  # whoever knew the old one is out
    failed.clear(person.email or "")
    return _come_back(db, person, guest, response)


def _bring(db: Session, guest: UUID, person: UUID) -> None:
    """What someone made before signing in comes with them."""
    for table in (Evolution, Photo, Asking, Choice, Kept, Draft, Symbiont, Invitation):
        db.query(table).filter(table.person_id == guest).update({"person_id": person})
    db.execute(delete(Person).where(Person.id == guest))


@router.post("/sign-out", status_code=204)
def sign_out(db: Database, response: Response, imogene: Annotated[str | None, Cookie()] = None) -> None:
    if imogene:
        db.execute(delete(SignIn).where(SignIn.token == _token(imogene)))
        db.commit()
    response.delete_cookie(COOKIE)
