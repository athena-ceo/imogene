# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Who may come in: for the admin only, who sees names and addresses and nothing that anyone made."""

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import claude
from .account import Admin, Admitted, Database, Known, invite, new_password_link, places_left, the_beta
from .leaving import erase
from .models import Invitation, Person
from .refusals import refuse
from .settings import settings

router = APIRouter(prefix="/api/people", tags=["people"], dependencies=[Admitted, Admin])


class Member(BaseModel):
    id: UUID
    name: str  # theirs, or while they have not said, what the invitation calls them
    email: str
    joined: datetime
    suspended: bool
    you: bool


class Invited(BaseModel):
    """An invitation that no account has taken the place of yet."""

    id: str
    name: str
    created: datetime
    came: bool  # the link was opened


class PublicBeta(BaseModel):
    on: bool
    places: int
    left: int


class People(BaseModel):
    beta: PublicBeta
    spent: float  # on Claude over the last day, in dollars
    limit: float
    members: list[Member]
    invited: list[Invited]


@router.get("")
def people(db: Database, person: Known) -> People:
    invitations = db.scalars(select(Invitation).order_by(Invitation.created.desc())).all()
    names = {i.person_id: i.note for i in invitations}
    members = db.scalars(select(Person).where(Person.email.is_not(None)).order_by(Person.created.desc()))
    beta = the_beta(db)
    return People(
        beta=PublicBeta(on=beta.on, places=beta.places, left=places_left(db, beta)),
        spent=claude.spent(db),
        limit=settings.claude_a_day,
        members=[
            Member(id=p.id, name=p.name or names.get(p.id, ""), email=p.email, joined=p.created, suspended=p.suspended is not None, you=p.id == person.id)
            for p in members
        ],
        invited=[
            Invited(id=i.code, name=i.note, created=i.created, came=i.person is not None)
            for i in invitations
            if i.person is None or i.person.email is None
        ],
    )


class BetaChange(BaseModel):
    on: bool | None = None
    places: int | None = Field(None, ge=0, le=10_000)


@router.patch("/beta", status_code=204)
def change_beta(c: BetaChange, db: Database) -> None:
    beta = the_beta(db, change=True)
    if c.on is not None:
        beta.on = c.on
    if c.places is not None:
        beta.places = c.places
    db.commit()


class Invitee(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class Made(BaseModel):
    code: str


@router.post("/invitations", status_code=201)
def make_invitation(i: Invitee, db: Database) -> Made:
    return Made(code=invite(db, i.name))


@router.delete("/invitations/{id}", status_code=204)
def withdraw(id: str, db: Database) -> None:
    found = db.get(Invitation, id, with_for_update=True)
    if found is None or (found.person and found.person.email):
        raise refuse(404, "invitation_unknown")
    if found.person:
        return erase(db, found.person)
    db.delete(found)
    db.commit()


def _other(db: Session, person: Person, id: UUID) -> Person:
    found = db.get(Person, id)
    if found is None or found.email is None:
        raise refuse(404, "person_missing")
    if found.id == person.id:  # the last admin would shut everyone out of this screen
        raise refuse(409, "yourself")
    return found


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
