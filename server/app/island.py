# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The island that grows from someone's kept images. Only what they chose themselves is stored: the browser, which draws the
island and knows its places, proposes the rest."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Path
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from .account import Admitted, Database, Member, Visitor
from .evolutions import my_kept
from .models import Worn

router = APIRouter(prefix="/api/island", tags=["island"], dependencies=[Admitted])
Place = Annotated[str, Path(pattern=r"^[a-z]{1,20}$")]


class Wearing(BaseModel):
    kept: UUID


@router.get("")
def chosen(db: Database, person: Visitor) -> dict[str, UUID]:
    """The kept image chosen for each place where one was."""
    if person is None:
        return {}
    return {w.place: w.kept_id for w in db.scalars(select(Worn).where(Worn.person_id == person.id))}


@router.put("/{place}", status_code=204)
def wear(place: Place, w: Wearing, db: Database, person: Member) -> None:
    kept = my_kept(db, person, w.kept)
    row = insert(Worn).values(person_id=person.id, place=place, kept_id=kept.id)
    db.execute(row.on_conflict_do_update(index_elements=["person_id", "place"], set_={"kept_id": kept.id}))
    db.commit()


@router.delete("/{place}", status_code=204)
def as_proposed(place: Place, db: Database, person: Member) -> None:
    db.execute(delete(Worn).where(Worn.person_id == person.id, Worn.place == place))
    db.commit()
