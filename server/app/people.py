# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Who may come in: for the admin only, who sees names and addresses and nothing that anyone made."""

from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from . import photos
from .account import Admin, Admitted, Database, Known, invite
from .models import Invitation, Person, Photo
from .refusals import refuse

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


class People(BaseModel):
    members: list[Member]
    invited: list[Invited]


@router.get("")
def people(db: Database, person: Known) -> People:
    invitations = db.scalars(select(Invitation).order_by(Invitation.created.desc())).all()
    names = {i.person_id: i.note for i in invitations}
    members = db.scalars(select(Person).where(Person.email.is_not(None)).order_by(Person.created.desc()))
    return People(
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


class Invitee(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class Made(BaseModel):
    code: str


@router.post("/invitations", status_code=201)
def make_invitation(i: Invitee, db: Database) -> Made:
    return Made(code=invite(db, i.name))


def _remove(db: Session, person: Person) -> None:
    """The person and everything they made. Their invitation goes too, or its link would let them in again."""
    files = db.scalars(select(Photo.id).where(Photo.person_id == person.id)).all()
    db.execute(delete(Invitation).where(Invitation.person_id == person.id))
    db.execute(delete(Person).where(Person.id == person.id))
    db.commit()
    photos.forget(files)


@router.delete("/invitations/{id}", status_code=204)
def withdraw(id: str, db: Database) -> None:
    found = db.get(Invitation, id, with_for_update=True)
    if found is None or (found.person and found.person.email):
        raise refuse(404, "invitation_unknown")
    if found.person:
        return _remove(db, found.person)
    db.delete(found)
    db.commit()


def _other(db: Session, person: Person, id: UUID) -> Person:
    found = db.get(Person, id)
    if found is None or found.email is None:
        raise refuse(404, "person_missing")
    if found.id == person.id:  # the last admin would shut everyone out of this screen
        raise refuse(409, "yourself")
    return found


class MemberChange(BaseModel):
    suspended: bool


@router.patch("/{id}", status_code=204)
def suspend(id: UUID, c: MemberChange, db: Database, person: Known) -> None:
    _other(db, person, id).suspended = datetime.now(timezone.utc) if c.suspended else None
    db.commit()


@router.delete("/{id}", status_code=204)
def remove(id: UUID, db: Database, person: Known) -> None:
    _remove(db, _other(db, person, id))
