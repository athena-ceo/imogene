# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The life on someone's island: which of their creatures came ashore and when, and what is remembered of the rest. The browser
lives it, always the same from the same landings; here it is only kept, so that it goes on from where it was."""

import json
from random import Random
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Path
from pydantic import AfterValidator, Base64Bytes, BaseModel, Field, model_validator
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from imogene_genome import Rules, breed, still, write
from imogene_genome.language import photos as used

from .account import Admitted, Database, Member
from .creatures import mine
from .evolutions import ImageOut, Photos, Seed, image_out, photos_of, planted
from .models import Chapter, Coat, Creature, Landing, Life, Moment, Person
from .playground import Planted, readable
from .refusals import refuse

router = APIRouter(prefix="/api/life", tags=["life"], dependencies=[Admitted])
GENES = 15
WIDE = 176  # metres on a side of the country
TOGETHER = 8  # creatures that come ashore at once
MOMENTS = 64
LITTER = 8  # images bred for a new kind to choose from
LONG = 2_000_000_000  # steps

Tick = Annotated[int, Field(ge=1, le=LONG)]


def _short(page: dict) -> dict:
    if len(json.dumps(page)) > 20_000:
        raise ValueError("too long for a page")
    return page


class Land(BaseModel):
    """What life is lived on: a number that chance comes from, and the country as the browser packed it."""

    seed: int = Field(ge=0, lt=1_000_000_000)
    country: Base64Bytes = Field(max_length=200_000)


class Ashore(BaseModel):
    """A creature that came ashore: when, where, and with which genes for the life it began."""

    creature: UUID
    line: int = Field(ge=1, le=10_000)
    at: Tick
    x: float = Field(ge=0, lt=WIDE)
    y: float = Field(ge=0, lt=WIDE)
    many: int = Field(ge=1, le=100)
    genes: list[Annotated[float, Field(ge=0, le=1)]] = Field(min_length=GENES, max_length=GENES)


class Coming(BaseModel):
    """`known` is how many landings the browser knew of: if there were others, it lived another life than this one."""

    known: int = Field(ge=0)
    land: Land | None = None  # for the first who come
    landings: list[Ashore] = Field(min_length=1, max_length=TOGETHER)


class Page(BaseModel):
    tick: Tick
    page: Annotated[dict, AfterValidator(_short)]


class Whole(BaseModel):
    """A moment from which life can go on exactly, as the browser packed it."""

    tick: Tick
    state: Base64Bytes = Field(max_length=4_000_000)


class Lived(BaseModel):
    """What was lived since the last time. `moments` are those worth keeping, the last one among them."""

    known: int = Field(ge=1)
    chapters: list[Page] = Field(min_length=1, max_length=1000)
    last: Whole
    moments: list[Tick] = Field(min_length=1, max_length=MOMENTS)

    @model_validator(mode="after")
    def ends_on_a_moment(self) -> "Lived":
        if self.last.tick != max(c.tick for c in self.chapters) or self.last.tick != max(self.moments):
            raise ValueError("what was lived ends on a moment")
        return self


Formula = Annotated[str, Field(min_length=1, max_length=20_000)]


class Parent(BaseModel):
    """The image that a new kind comes from, and the chance it is given."""

    formula: Formula
    seed: Seed


class Worn(BaseModel):
    """What a kind wears from now on."""

    known: int = Field(ge=1)
    line: int = Field(ge=1, le=10_000)
    since: Tick
    formula: Formula


class CoatOut(BaseModel):
    kind: int
    line: int
    image: ImageOut


class LifeOut(BaseModel):
    land: Land | None = None
    landings: list[Ashore] = []
    chapters: list[Page] = []
    moments: list[int] = []
    last: Whole | None = None
    coats: list[CoatOut] = []


def _landings(db: Session, person: Person) -> list[Landing]:
    return list(db.scalars(select(Landing).where(Landing.person_id == person.id).order_by(Landing.id)))


def _same(db: Session, person: Person, known: int) -> None:
    """Nobody else changes this life meanwhile, and the browser lived this one."""
    db.execute(select(Life.person_id).where(Life.person_id == person.id).with_for_update())
    if db.scalar(select(func.count()).select_from(Landing).where(Landing.person_id == person.id)) != known:
        raise refuse(409, "life_elsewhere")


def end(db: Session, person: Person) -> None:
    """The country is gone, and all who lived there with it."""
    db.execute(delete(Life).where(Life.person_id == person.id))


@router.get("", response_model_exclude_none=True)
def life(db: Database, person: Member) -> LifeOut:
    its = db.get(Life, person.id)
    if its is None:
        return LifeOut()
    last = db.scalar(select(Moment).where(Moment.person_id == person.id).order_by(Moment.tick.desc()).limit(1))
    return LifeOut(
        land=Land.model_construct(seed=its.seed, country=its.country),
        landings=[Ashore(creature=l.creature_id, line=l.line, at=l.at, x=l.x, y=l.y, many=l.many, genes=l.genes) for l in _landings(db, person)],
        chapters=[Page.model_construct(tick=c.tick, page=c.page) for c in db.scalars(select(Chapter).where(Chapter.person_id == person.id).order_by(Chapter.tick))],
        moments=list(db.scalars(select(Moment.tick).where(Moment.person_id == person.id).order_by(Moment.tick))),
        last=last and Whole.model_construct(tick=last.tick, state=last.state),
        coats=[CoatOut(kind=c.kind, line=c.line, image=image_out(readable(c.formula))) for c in db.scalars(select(Coat).where(Coat.person_id == person.id).order_by(Coat.kind))],
    )


@router.post("/landings", status_code=204)
def ashore(c: Coming, db: Database, person: Member) -> None:
    """Creatures come ashore. Whatever was lived from then on without them never was."""
    for l in c.landings:
        mine(db, person, l.creature)
    if c.land:
        db.execute(insert(Life).values(person_id=person.id, seed=c.land.seed, country=c.land.country).on_conflict_do_nothing())
    if db.get(Life, person.id) is None:
        raise refuse(409, "life_elsewhere")
    _same(db, person, c.known)
    first = min(l.at for l in c.landings)
    for table in (Chapter, Moment):
        db.execute(delete(table).where(table.person_id == person.id, table.tick >= first))
    db.execute(delete(Coat).where(Coat.person_id == person.id, Coat.since >= first))
    for l in c.landings:
        db.add(Landing(person_id=person.id, creature_id=l.creature, **l.model_dump(exclude={"creature"})))
        db.flush()  # in the order they came
    db.commit()


@router.post("/chapters", status_code=204)
def lived(l: Lived, db: Database, person: Member) -> None:
    """Remember what was lived, and let go of the moments that are no longer worth their place."""
    _same(db, person, l.known)
    db.execute(insert(Chapter).values([{"person_id": person.id, "tick": c.tick, "page": c.page} for c in l.chapters]).on_conflict_do_nothing())
    db.execute(insert(Moment).values(person_id=person.id, tick=l.last.tick, state=l.last.state).on_conflict_do_nothing())
    # another screen may have lived further
    db.execute(delete(Moment).where(Moment.person_id == person.id, Moment.tick < l.last.tick, Moment.tick.not_in(l.moments)))
    db.commit()


@router.get("/moments/{tick}")
def moment(tick: int, db: Database, person: Member) -> Whole:
    found = db.get(Moment, (person.id, tick)) if tick <= LONG else None
    if found is None:
        raise refuse(404, "life_elsewhere")
    return Whole.model_construct(tick=tick, state=found.state)


@router.post("/coats")
def bred(p: Parent, person: Member) -> list[ImageOut]:
    """Young of an image, for a new kind to wear one of them: always the same ones from the same chance."""
    parent = still(readable(p.formula))
    return [image_out(b.expression) for b in breed([parent], LITTER, Random(p.seed), Rules(photos=used(parent)))]


@router.put("/coats/{kind}", status_code=204)
def worn(kind: Annotated[int, Path(ge=1, le=LONG)], w: Worn, db: Database, person: Member) -> None:
    """Remember what a kind wears. The first to say so is right."""
    _same(db, person, w.known)
    row = insert(Coat).values(person_id=person.id, kind=kind, line=w.line, since=w.since, formula=write(readable(w.formula)))
    db.execute(row.on_conflict_do_nothing())
    db.commit()


@router.post("/coats/{kind}/image", status_code=201)
def brought(kind: int, db: Database, person: Member) -> Planted:
    """The image of a kind that comes home, as one of the person's own: it can be bred like any other."""
    coat = db.get(Coat, (person.id, kind), with_for_update=True) if kind <= LONG else None
    if coat is None:
        raise refuse(404, "life_elsewhere")
    if coat.image_id is None:
        ancestor = select(Creature).join(Landing, Landing.creature_id == Creature.id).where(Landing.person_id == person.id, Landing.line == coat.line)
        skin = db.scalars(ancestor.order_by(Landing.id).limit(1)).one().skin
        pair: Photos = photos_of(skin.generation.evolution) if skin else (None, None)
        coat.image_id = planted(db, person, readable(coat.formula), pair, skin).id
    db.commit()
    return Planted(image=coat.image_id)
