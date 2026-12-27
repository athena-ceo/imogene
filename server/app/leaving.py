# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Leaving Imogene, and taking everything along."""

from fastapi import APIRouter, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from . import photos
from .account import COOKIE, Admitted, Database, Member, prove
from .models import Creature, Evolution, Invitation, Kept, Person, Photo, Snapshot
from .refusals import refuse

router = APIRouter(prefix="/api/account/leave", tags=["account"], dependencies=[Admitted])


def erase(db: Session, person: Person) -> None:
    """The person and everything they made. Their invitation goes too, or its link would let them in again."""
    files = [id for table in (Photo, Snapshot) for id in db.scalars(select(table.id).where(table.person_id == person.id))]
    db.execute(delete(Invitation).where(Invitation.person_id == person.id))
    db.execute(delete(Person).where(Person.id == person.id))
    db.commit()
    photos.forget(files)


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
