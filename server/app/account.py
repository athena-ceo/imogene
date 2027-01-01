# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Accounts. A visitor gets a person of their own at their first evolution; an account adds an address and a password."""

import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, Header, Response
from pydantic import BaseModel, Field
from pydantic.networks import validate_email
from pydantic_core import PydanticCustomError
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .activity import Why, came, tally
from .db import database
from .history import Shown, noted, now
from .models import Asking, Choice, Door, Draft, Evolution, Kept, NewPassword, Person, Photo, SignIn, Step, Symbiont
from .refusals import refuse
from .settings import settings

router = APIRouter(prefix="/api/account", tags=["account"])
Database = Annotated[Session, Depends(database)]
COOKIE = "imogene"
LASTS = timedelta(days=180)
LINK_LASTS = timedelta(days=1)


class Often:
    """What may happen only so many times in so many seconds, to an address. It is remembered here, and nowhere for long."""

    def __init__(self, times: int, seconds: int, code: str = "too_many_tries") -> None:
        self.times, self.seconds, self.code = times, seconds, code
        self._seen: dict[str, deque[float]] = defaultdict(lambda: deque(maxlen=times))  # older ones change nothing
        self._lock = Lock()

    def check(self, who: str) -> None:
        now = time.monotonic()
        with self._lock:
            for key in [k for k, seen in self._seen.items() if now - seen[-1] >= self.seconds]:
                del self._seen[key]
            if len([t for t in self._seen.get(who, ()) if now - t < self.seconds]) >= self.times:
                raise refuse(429, self.code)

    def add(self, who: str) -> None:
        with self._lock:
            self._seen[who].append(time.monotonic())

    def clear(self, who: str) -> None:
        with self._lock:
            self._seen.pop(who, None)


failed = Often(8, 600)  # wrong passwords, for an e-mail address
opened = Often(5, 600)  # accounts opened, from one place on the network
grown = Often(120, 60, "too_fast")  # what visitors ask the server to grow, from one place on the network: a program would go on and on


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
    came(db, found.person)
    return found.person


Visitor = Annotated[Person | None, Depends(visitor)]
Place = Annotated[str | None, Header(alias="X-Real-IP")]  # on the network, as nginx says; remembered for minutes, and never stored


def unhurried(person: Visitor, place: Place = None) -> None:
    """A visitor costs nothing but the server's time, of which a program could take all."""
    if place and (person is None or person.email is None):
        grown.check(place)
        grown.add(place)


Unhurried = Depends(unhurried)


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
        tally(db, "guests")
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
    why: Why | None = None  # what they were about to do
    followed: bool = False  # whether the admin may see what they do: nobody has to say yes
    trap: str = Field("", max_length=200)  # nobody sees this field: only a program fills it in


def _name(given: str) -> str:
    if not (name := given.strip()):
        raise refuse(422, "name_missing")
    return name


class Me(BaseModel):
    email: str | None = None
    name: str = ""
    admin: bool = False
    followed: bool = False  # whether they let the admin see what they do
    words: bool = False  # whether images can be described in words
    door: Literal["open", "closed"] = "open"  # whether anyone may open an account
    contact: str = ""


def the_door(db: Session) -> Door:
    return db.get_one(Door, 1)


def _me(db: Session, person: Person | None) -> Me:
    known = {"email": person.email, "name": person.name, "admin": person.admin, "followed": person.followed is not None} if person else {}
    return Me(**known, words=bool(settings.anthropic_api_key), door="open" if the_door(db).open else "closed", contact=settings.contact)


@router.get("")
def me(db: Database, person: Visitor) -> Me:
    """Every page asks this once as it opens."""
    if person is None:
        tally(db, "opened")
        db.commit()
    return _me(db, person)


class Asked(BaseModel):
    why: Why


@router.post("/asked", status_code=204, dependencies=[Unhurried])
def asked(a: Asked, db: Database) -> None:
    """Someone without an account came to something that needs one. Who it was is not remembered."""
    tally(db, "asked", a.why)
    db.commit()


@router.post("", status_code=201)
def open_account(who: Newcomer, db: Database, person: Visitor, response: Response, place: Place = None) -> Me:
    if who.trap:
        raise refuse(400, "unexpected")
    name = _name(who.name)
    email = _address(who.email)
    password = _password(who.password)
    if not the_door(db).open:
        raise refuse(403, "door_closed")
    if place:
        opened.check(place)
    if person is None or person.email is not None:  # and not someone who has begun, whose work stays theirs
        person = Person()
        db.add(person)
    person.name, person.email, person.password = name, email, password
    try:
        db.flush()
    except IntegrityError:
        raise refuse(409, "email_taken") from None
    tally(db, "members")
    tally(db, "joined", who.why)
    person.followed = now() if who.followed else None
    noted(db, person, "joined", who.why)
    remember(db, person, response)
    db.commit()
    if place:
        opened.add(place)
    return _me(db, person)


class Changed(BaseModel):
    name: str | None = Field(None, max_length=60)
    followed: bool | None = None


@router.patch("")
def change(who: Changed, db: Database, person: Member) -> Me:
    """Another name, or what the admin may see. To take that back erases all that was seen."""
    db.refresh(person, with_for_update=True)  # no step is being noted meanwhile
    if who.name is not None:
        person.name = _name(who.name)
    if who.followed is not None and who.followed != (person.followed is not None):
        person.followed = now() if who.followed else None
        db.execute(delete(Step).where(Step.person_id == person.id))
    db.commit()
    return _me(db, person)


class Doing(BaseModel):
    what: Shown


@router.post("/step", status_code=204)
def step(d: Doing, db: Database, person: Member) -> None:
    """What the browser alone knows of: a page that is opened, or an image that is shared."""
    noted(db, person, d.what)
    db.commit()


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


class Code(BaseModel):
    code: str = Field(max_length=100)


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
    for table in (Evolution, Photo, Asking, Choice, Kept, Draft, Symbiont):
        db.query(table).filter(table.person_id == guest).update({"person_id": person})
    db.execute(delete(Person).where(Person.id == guest))


@router.post("/sign-out", status_code=204)
def sign_out(db: Database, response: Response, imogene: Annotated[str | None, Cookie()] = None) -> None:
    if imogene:
        db.execute(delete(SignIn).where(SignIn.token == _token(imogene)))
        db.commit()
    response.delete_cookie(COOKIE)
