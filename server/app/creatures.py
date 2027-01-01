# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The menagerie: the creatures someone keeps, dressed in images, each with its parents. The browser breeds them, tries them
and brings them to life; here their genes are only remembered."""

import json
from collections.abc import Collection
from datetime import datetime, timezone
from typing import Annotated, Self
from uuid import UUID

from fastapi import APIRouter
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, model_validator
from sqlalchemy import or_, select, union
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from .account import Database, Member, Visitor
from .evolutions import ImageOut, Photos, expression, image_out, my_individual, photos_of
from .history import noted
from .models import Creature, Homecoming, Individual, Kept, Landing, Person
from .refusals import refuse

router = APIRouter(prefix="/api/creatures", tags=["creatures"])
MOST = 12_000  # characters of genes: several times what the largest body takes


def _short(genes: dict) -> dict:
    if len(json.dumps(genes)) > MOST:
        raise ValueError("too long for a creature")
    return genes


Genes = Annotated[dict, AfterValidator(_short)]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]


class Skin(BaseModel):
    """An image that a creature wears: one the person grew, or one of Imogene's own, which the browser knows by name."""

    image: UUID | None = None
    own: Name | None = None

    @model_validator(mode="after")
    def one(self) -> Self:
        if (self.image is None) == (self.own is None):
            raise ValueError("one image, the person's or Imogene's own")
        return self


class CreatureOut(BaseModel):
    id: UUID
    genes: dict
    name: str
    founder: str | None
    skin: Skin
    parents: list[UUID]
    kept: bool


class Worn(ImageOut):
    name: str
    photos: Photos


class Menagerie(BaseModel):
    """Every creature that is kept or that a kept one descends from, the oldest first, and the person's images that they wear,
    or wore when they came ashore."""

    creatures: list[CreatureOut]
    images: dict[UUID, Worn]


class Newborn(BaseModel):
    genes: Genes
    name: Name
    skin: Skin
    founder: Name | None = None  # which of those that everyone begins with
    parents: list[UUID] = Field([], max_length=2)
    kept: bool = True

    @model_validator(mode="after")
    def born_once(self) -> Self:
        if self.founder and self.parents:
            raise ValueError("those that everyone begins with have no parents")
        return self


class Change(BaseModel):
    name: Name | None = None
    skin: Skin | None = None
    kept: bool | None = None


def skin_of(it: Creature | Landing | Homecoming) -> Skin:
    return Skin(image=it.skin_id, own=it.own)


def creature_out(c: Creature) -> CreatureOut:
    return CreatureOut(
        id=c.id, genes=c.genes, name=c.name, founder=c.founder, skin=skin_of(c),
        parents=[p for p in (c.parent_id, c.other_id) if p], kept=c.kept is not None,
    )


def mine(db: Session, person: Person, id: UUID) -> Creature:
    found = db.get(Creature, id)
    if found is None or found.person_id != person.id:
        raise refuse(404, "creature_missing")
    return found


def _worn(db: Session, person: Person, skin: Skin) -> dict[str, UUID | str | None]:
    return {"skin_id": skin.image and my_individual(db, person, skin.image).id, "own": skin.own}


def images(db: Session, person: Person, ids: Collection[UUID]) -> dict[UUID, Worn]:
    """The person's images that creatures wear, by the names these were kept under."""
    found = db.scalars(select(Individual).where(Individual.id.in_(ids)))
    names = {id: name for id, name in db.execute(select(Kept.individual_id, Kept.name).where(Kept.person_id == person.id))}
    return {i.id: Worn(**image_out(expression(i)).model_dump(), name=names.get(i.id, ""), photos=photos_of(i.generation.evolution)) for i in found}


def _forget(db: Session, c: Creature | None) -> None:
    """Take away what nothing needs any more: the creature, then those of its ancestors that were there only for it."""
    while c and c.kept is None and c.founder is None:
        if db.scalar(select(Creature.id).where(or_(Creature.parent_id == c.id, Creature.other_id == c.id)).limit(1)):
            return
        # its descendants live on the island, or something came home from them
        if any(db.scalar(select(t.creature_id).where(t.creature_id == c.id).limit(1)) for t in (Landing, Homecoming)):
            return
        above = [db.get(Creature, p) for p in {c.parent_id, c.other_id} if p]
        db.delete(c)
        db.flush()
        for other in above[1:]:
            _forget(db, other)
        c = above[0] if above else None


def _tidy(db: Session, last: Creature) -> None:
    """Take away those let go before `last`, which can still be brought back as it was, with its parents."""
    left = select(Creature.id).where(Creature.person_id == last.person_id, Creature.kept.is_(None), Creature.id != last.id)
    for id in db.scalars(left).all():
        _forget(db, db.get(Creature, id))


@router.get("", response_model_exclude_none=True)
def menagerie(db: Database, person: Visitor) -> Menagerie:
    if person is None:
        return Menagerie(creatures=[], images={})
    found = db.scalars(select(Creature).where(Creature.person_id == person.id).order_by(Creature.created, Creature.id)).all()
    ids = db.scalars(union(*(select(t.skin_id).where(t.person_id == person.id) for t in (Creature, Landing, Homecoming)))).all()
    return Menagerie(creatures=[creature_out(c) for c in found], images=images(db, person, [i for i in ids if i]))


@router.post("", status_code=201, response_model_exclude_none=True)
def born(n: Newborn, db: Database, person: Member) -> CreatureOut:
    """Remember a creature: one that is kept, or one that is bred from. One that everyone begins with is there once."""
    parents = [mine(db, person, p).id for p in dict.fromkeys(n.parents)]
    row = insert(Creature).values(
        person_id=person.id, genes=n.genes, name=n.name, founder=n.founder, **_worn(db, person, n.skin),
        parent_id=parents[0] if parents else None, other_id=parents[1] if len(parents) > 1 else None,
        kept=datetime.now(timezone.utc) if n.kept else None,
    )
    id = db.scalar(row.on_conflict_do_nothing(index_elements=["person_id", "founder"]).returning(Creature.id))
    c = db.get(Creature, id) if id else db.scalar(select(Creature).where(Creature.person_id == person.id, Creature.founder == n.founder))
    assert c
    if id and n.kept:
        noted(db, person, "kept creature")
    db.commit()
    return creature_out(c)


@router.patch("/{id}", status_code=204)
def change(id: UUID, change: Change, db: Database, person: Member) -> None:
    """Rename a creature, dress it, let it go or have it back."""
    c = mine(db, person, id)
    if change.name:
        c.name = change.name
    if change.skin:
        for column, value in _worn(db, person, change.skin).items():
            setattr(c, column, value)
        noted(db, person, "dressed")
    if change.kept is not None and change.kept != (c.kept is not None):
        c.kept = datetime.now(timezone.utc) if change.kept else None
        db.flush()
        if not change.kept:
            _tidy(db, c)
    db.commit()
