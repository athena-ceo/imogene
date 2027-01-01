# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The island of each person: its land, and the images it wears. Only what they chose themselves is stored: the browser, which
draws the island and knows its places, proposes the rest."""

from typing import Annotated, Self
from uuid import UUID

from fastapi import APIRouter, Path
from pydantic import Base64Bytes, BaseModel, Field, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from . import photos
from .account import Database, Member
from .evolutions import my_kept
from .history import noted
from .life import end
from .models import Individual, Island, Kept, Life, Person, Worn

router = APIRouter(prefix="/api/island", tags=["island"])
PLAIN = r"^[a-z]{1,20}$"
Place = Annotated[str, Path(pattern=PLAIN)]
SEEDS = 1_000_000_000
FINE = 128  # heights on a side of the land, one byte each


class Wearing(BaseModel):
    """An image that a place wears: one the person kept, or one of Imogene's own, which the browser knows by name."""

    kept: UUID | None = None
    own: str | None = Field(None, pattern=PLAIN)

    @model_validator(mode="after")
    def one(self) -> Self:
        if (self.kept is None) == (self.own is None):
            raise ValueError("one image, kept or Imogene's own")
        return self


class Land(BaseModel):
    """What the browser makes a land from: a number, and the heights it read from an image if the land has the form of one."""

    seed: int = Field(ge=0, lt=SEEDS)
    relief: Base64Bytes | None = None

    @model_validator(mode="after")
    def whole(self) -> Self:
        if self.relief is not None and len(self.relief) != FINE * FINE:
            raise ValueError("a land has so many heights, no more and no fewer")
        return self


class IslandOut(BaseModel):
    land: Land
    worn: dict[str, Wearing]
    free: list[UUID]  # the kept images that Imogene may place: no photo as it is, and on another land, only those kept since
    alive: bool  # animals live there


def _land(its: Island | None, person: Person) -> Land:
    """Someone who never chose a land has one all the same, nobody else's: it comes from who they are."""
    if its is None:
        return Land(seed=person.id.int % SEEDS)
    return Land.model_construct(seed=its.seed, relief=its.relief)


@router.get("", response_model_exclude_none=True)
def island(db: Database, person: Member) -> IslandOut:
    """The land, and the image chosen for each place where one was."""
    worn = db.scalars(select(Worn).where(Worn.person_id == person.id))
    its = db.get(Island, person.id)
    free = select(Kept.id).join(Individual).where(Kept.person_id == person.id, Individual.formula != photos.PLAIN)
    return IslandOut(
        land=_land(its, person),
        worn={w.place: Wearing(kept=w.kept_id, own=w.own) for w in worn},
        free=list(db.scalars(free.where(Kept.created > its.made) if its else free)),
        alive=db.get(Life, person.id) is not None,
    )


@router.put("", status_code=204)
def reshape(land: Land, db: Database, person: Member) -> None:
    """Another land in place of theirs, which is gone. What was chosen for its places stays; what Imogene
    had placed does not, and neither does the life on it."""
    end(db, person)
    chosen = {"seed": land.seed, "relief": land.relief, "made": func.now()}
    row = insert(Island).values(person_id=person.id, **chosen)
    db.execute(row.on_conflict_do_update(index_elements=["person_id"], set_=chosen))
    noted(db, person, "shaped")
    db.commit()


@router.put("/{place}", status_code=204)
def wear(place: Place, w: Wearing, db: Database, person: Member) -> None:
    image = {"kept_id": w.kept and my_kept(db, person, w.kept).id, "own": w.own}
    row = insert(Worn).values(person_id=person.id, place=place, **image)
    db.execute(row.on_conflict_do_update(index_elements=["person_id", "place"], set_=image))
    noted(db, person, "placed")
    db.commit()


@router.delete("/{place}", status_code=204)
def as_proposed(place: Place, db: Database, person: Member) -> None:
    db.execute(delete(Worn).where(Worn.person_id == person.id, Worn.place == place))
    db.commit()
