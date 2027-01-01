# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Who has an account, and how things go: for the admin only, who sees names, addresses and numbers, and nothing that anyone made."""

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import claude
from .account import Admin, Database, Known, new_password_link, the_door
from .activity import Activity, activity
from .history import History, history
from .leaving import erase
from .models import Person
from .refusals import refuse
from .settings import settings

router = APIRouter(prefix="/api/people", tags=["people"], dependencies=[Admin])


class Member(BaseModel):
    id: UUID
    name: str
    email: str
    joined: datetime
    suspended: bool
    you: bool
    followed: bool  # whether they let their steps be seen


class People(BaseModel):
    open: bool  # whether anyone may open an account
    spent: float  # on Claude over the last day, in dollars
    limit: float
    members: list[Member]


@router.get("")
def people(db: Database, person: Known) -> People:
    members = db.scalars(select(Person).where(Person.email.is_not(None)).order_by(Person.created.desc()))
    return People(
        open=the_door(db).open,
        spent=claude.spent(db),
        limit=settings.claude_a_day,
        members=[
            Member(id=p.id, name=p.name, email=p.email, joined=p.created, suspended=p.suspended is not None, you=p.id == person.id, followed=p.followed is not None)
            for p in members
        ],
    )


class DoorChange(BaseModel):
    open: bool


@router.patch("/door", status_code=204)
def turn(c: DoorChange, db: Database) -> None:
    """Shut, nobody opens an account: for a day when too many would. Visitors still play."""
    the_door(db).open = c.open
    db.commit()


@router.get("/activity")
def how_it_goes(db: Database, days: Annotated[int | None, Query(ge=1, le=760)] = None) -> Activity:
    """What people do, all together, over so many days or since the numbers began."""
    return activity(db, days)


class Made(BaseModel):
    code: str


def _other(db: Session, person: Person, id: UUID) -> Person:
    found = db.get(Person, id)
    if found is None or found.email is None:
        raise refuse(404, "person_missing")
    if found.id == person.id:  # the last admin would shut everyone out of this screen
        raise refuse(409, "yourself")
    return found


@router.get("/{id}/history")
def what_they_do(id: UUID, db: Database, person: Known) -> History:
    """Step by step, if they said that it may be seen."""
    found = _other(db, person, id)
    if found.followed is None:
        raise refuse(404, "not_followed")
    return history(db, found)


@router.post("/{id}/new-password", status_code=201)
def new_password(id: UUID, db: Database, person: Known) -> Made:
    return Made(code=new_password_link(db, _other(db, person, id)))


class MemberChange(BaseModel):
    suspended: bool


@router.patch("/{id}", status_code=204)
def suspend(id: UUID, c: MemberChange, db: Database, person: Known) -> None:
    _other(db, person, id).suspended = datetime.now(timezone.utc) if c.suspended else None
    db.commit()


@router.delete("/{id}", status_code=204)
def remove(id: UUID, db: Database, person: Known) -> None:
    erase(db, _other(db, person, id))
