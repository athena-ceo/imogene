# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Leaving Imogene, and taking everything along."""

from datetime import timedelta

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from . import photos
from .account import COOKIE, Database, Member, prove
from .activity import today
from .history import STEPS_LAST, now
from .models import Creature, Evolution, Kept, Person, Photo, Snapshot, Step, Tally
from .refusals import refuse

GUEST_LASTS = timedelta(days=30)  # since they last came; web/src/guest.ts says so to them
TALLY_LASTS = timedelta(days=760)  # 25 months, the most that the CNIL advises

router = APIRouter(prefix="/api/account/leave", tags=["account"])


def erase(db: Session, person: Person) -> None:
    """The person and everything they made."""
    files = [id for table in (Photo, Snapshot) for id in db.scalars(select(table.id).where(table.person_id == person.id))]
    db.execute(delete(Person).where(Person.id == person.id))
    db.commit()
    photos.forget(files)


def sweep(db: Session) -> None:
    """Visitors who have not come back for a while, steps of members long ago, and numbers too old to be compared with. Backups forget them in turn."""
    for guest in db.scalars(select(Person).where(Person.email.is_(None), Person.seen < today() - GUEST_LASTS)).all():
        erase(db, guest)
    db.execute(delete(Step).where(Step.until < now() - STEPS_LAST))
    db.execute(delete(Tally).where(Tally.day < today() - TALLY_LASTS))
    db.commit()


class Belongings(BaseModel):
    """What goes with someone who leaves, as they count it."""

    evolutions: int
    kept: int
    photos: int
    creatures: int
    portraits: int


@router.get("")
def belongings(db: Database, person: Member) -> Belongings:
    def count(table: type[Evolution | Kept | Photo | Creature | Snapshot], *which: object) -> int:
        return db.scalar(select(func.count()).select_from(table).where(table.person_id == person.id, *which)) or 0

    return Belongings(evolutions=count(Evolution, Evolution.removed.is_(None)), kept=count(Kept), photos=count(Photo), creatures=count(Creature, Creature.kept.is_not(None)), portraits=count(Snapshot))


class Goodbye(BaseModel):
    password: str = Field(max_length=200)


@router.post("", status_code=204)
def leave(g: Goodbye, db: Database, person: Member, response: Response) -> None:
    if person.admin:  # or nobody could look after the others
        raise refuse(409, "admin_stays")
    if not prove(person.email or "", g.password, person):
        raise refuse(401, "password_wrong")
    erase(db, person)
    response.delete_cookie(COOKIE)
