# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The island that grows from someone's kept images. Only what they chose themselves is stored: the browser, which draws the
island and knows its places, proposes the rest."""

from typing import Annotated, Self
from uuid import UUID

from fastapi import APIRouter, Path
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from .account import Admitted, Database, Member, Visitor
from .evolutions import my_kept
from .models import Worn

router = APIRouter(prefix="/api/island", tags=["island"], dependencies=[Admitted])
PLAIN = r"^[a-z]{1,20}$"
Place = Annotated[str, Path(pattern=PLAIN)]


class Wearing(BaseModel):
    """An image that a place wears: one the person kept, or one of Imogene's own, which the browser knows by name."""

    kept: UUID | None = None
    own: str | None = Field(None, pattern=PLAIN)

    @model_validator(mode="after")
    def one(self) -> Self:
        if (self.kept is None) == (self.own is None):
            raise ValueError("one image, kept or Imogene's own")
        return self


@router.get("", response_model_exclude_none=True)
def chosen(db: Database, person: Visitor) -> dict[str, Wearing]:
    """The image chosen for each place where one was."""
    if person is None:
        return {}
    return {w.place: Wearing(kept=w.kept_id, own=w.own) for w in db.scalars(select(Worn).where(Worn.person_id == person.id))}


@router.put("/{place}", status_code=204)
def wear(place: Place, w: Wearing, db: Database, person: Member) -> None:
    image = {"kept_id": w.kept and my_kept(db, person, w.kept).id, "own": w.own}
    row = insert(Worn).values(person_id=person.id, place=place, **image)
    db.execute(row.on_conflict_do_update(index_elements=["person_id", "place"], set_=image))
    db.commit()


@router.delete("/{place}", status_code=204)
def as_proposed(place: Place, db: Database, person: Member) -> None:
    db.execute(delete(Worn).where(Worn.person_id == person.id, Worn.place == place))
    db.commit()
