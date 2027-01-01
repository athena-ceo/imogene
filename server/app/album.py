# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The album: portraits of someone's creatures, as they were taken. The files are kept with the photos, and leave with them."""

from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Form, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel, StringConstraints
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import creatures, photos
from .account import Database, Known, Member
from .history import noted
from .models import Person, Snapshot
from .refusals import refuse

router = APIRouter(prefix="/api/album", tags=["album"])
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class SnapshotOut(BaseModel):
    id: UUID
    name: str
    width: int
    height: int
    sitter_id: UUID | None  # the creature it is about, while it is known
    created: datetime


def _mine(db: Session, person: Person, id: UUID) -> Snapshot:
    found = db.get(Snapshot, id)
    if found is None or found.person_id != person.id:
        raise refuse(404, "snapshot_missing")
    return found


@router.post("", status_code=201)
def take(file: UploadFile, name: Annotated[Name, Form()], db: Database, person: Member, sitter: Annotated[UUID | None, Form()] = None) -> SnapshotOut:
    if sitter:
        creatures.mine(db, person, sitter)
    image = photos.received(file)
    snapshot = Snapshot(person_id=person.id, name=name, width=image.width, height=image.height, sitter_id=sitter)
    db.add(snapshot)
    db.flush()
    photos.store(snapshot.id, image)
    noted(db, person, "portrait")
    db.commit()
    return SnapshotOut.model_validate(snapshot, from_attributes=True)


@router.get("")
def album(db: Database, person: Known) -> list[SnapshotOut]:
    found = db.scalars(select(Snapshot).where(Snapshot.person_id == person.id).order_by(Snapshot.created.desc()))
    return [SnapshotOut.model_validate(s, from_attributes=True) for s in found]


@router.get("/{id}")
def show(id: UUID, db: Database, person: Known) -> FileResponse:
    _mine(db, person, id)
    return photos.sent(id)


@router.delete("/{id}", status_code=204)
def remove(id: UUID, db: Database, person: Known) -> None:
    db.delete(_mine(db, person, id))
    db.commit()
    photos.forget([id])
