# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The warm pond: parts of someone's images that did well, and wait for another life.

Most get in by themselves. The server knows which parts come back in the images that were chosen, the browser sees which
of them are worth looking at: so the one proposes, the other picks, and the first makes sure of it. A symbiont stays as
it is. Each image that takes one in has a copy of its own, which changes over the generations as the rest of it does.
"""

from collections import Counter
from collections.abc import Sequence
from datetime import datetime
from random import Random, SystemRandom
from typing import Literal
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import and_, or_, select
from sqlalchemy.orm import Session

from imogene_genome import Node, Rules, read, settle, write
from imogene_genome.breeding import Change
from imogene_genome.language import get, outline
from imogene_genome.language import photos as used
from imogene_genome.pond import Find, earlier, finds, kinds, lives_alone, look, part, shades

from . import evolutions
from .account import Admitted, Database, Known, Visitor, Welcome
from .evolutions import ImageOut, Photos, Seed, image_out, my_individual, now, photos_of, planted
from .models import Choice, Evolution, Generation, Individual, Kept, Person, Symbiont
from .playground import PathText, Planted, Text, readable
from .refusals import refuse

router = APIRouter(prefix="/api/pond", tags=["pond"], dependencies=[Admitted])
ROOM = 18  # as many as one can tell apart in it
AT_ONCE = 2  # that drop in together
AT_FIRST = 6  # into an empty pond, so that it isn't one
PROPOSED = 24  # for the browser to look at
CHOSEN = 400  # images that are looked through, the latest
HOSTS = 12  # that are shown around a symbiont
VERSIONS = 2  # of a part, before what it is now

Why = Literal["popular", "interesting", "hand"]


# ---- what goes out


class Host(ImageOut):
    id: UUID
    name: str
    photos: Photos


class SymbiontOut(BaseModel):
    id: UUID
    formula: str
    image: ImageOut  # the part by itself, in colours of the image it came from
    why: Why
    images: int  # that had it, when it dropped in
    evolutions: int
    origin: UUID | None
    name: str  # what the image it came from is called, if it was kept
    fresh: bool  # dropped in the last time some did
    living: int  # images that have it now
    hosts: list[Host]  # the latest of them


class Proposed(BaseModel):
    formula: str
    image: ImageOut
    popular: bool


class Stirring(BaseModel):
    """What could drop in, for the browser to look at. Nothing, if no image was chosen since the last time."""

    room: int  # how many may
    proposed: list[Proposed]


# ---- the images someone chose


def _chosen(db: Session, person: Person) -> tuple[list[Individual], dict[UUID, str]]:
    """Those they kept, and those they bred from in evolutions they still have, oldest first, the kept
    ones after the others; and the names of these."""
    names = {i: name for i, name in db.execute(select(Kept.individual_id, Kept.name).where(Kept.person_id == person.id))}
    bred = select(Choice.individual_id).where(Choice.person_id == person.id, Choice.kind == "bred")
    theirs = select(Individual).join(Generation).join(Evolution).where(Evolution.person_id == person.id)
    found = theirs.where(or_(Individual.id.in_(names), and_(Evolution.removed.is_(None), Individual.id.in_(bred))))
    latest = list(db.scalars(found.order_by(Generation.created.desc(), Individual.place.desc()).limit(CHOSEN)))[::-1]
    return sorted(latest, key=lambda i: i.id in names), names


def living(db: Session, person: Person) -> list[Symbiont]:
    mine = select(Symbiont).where(Symbiont.person_id == person.id, Symbiont.gone.is_(None))
    return list(db.scalars(mine.order_by(Symbiont.created, Symbiont.id)))


def _kind(s: Symbiont) -> str:
    return outline(part(s.formula))


def _hosts(s: Symbiont, chosen: Sequence[Individual]) -> list[Individual]:
    """The images that have a symbiont, the latest first, those of different evolutions before others of the same."""
    kind, met = _kind(s), Counter[UUID]()
    turn = []
    for i in reversed(chosen):
        if kind in kinds(i.formula):
            turn.append((met[i.generation.evolution_id], i))
            met[i.generation.evolution_id] += 1
    return [i for _, i in sorted(turn, key=lambda t: t[0])]


def _out(db: Session, person: Person) -> list[SymbiontOut]:
    chosen, names = _chosen(db, person)

    def one(s: Symbiont) -> SymbiontOut:
        hosts = _hosts(s, chosen)
        return SymbiontOut(
            id=s.id,
            formula=s.formula,
            image=image_out(read(s.look)),
            why=s.why,
            images=s.images,
            evolutions=s.evolutions,
            origin=s.image_id,
            name=names.get(s.image_id, "") if s.image_id else "",
            fresh=s.why != "hand" and s.created == person.stirred,
            living=len(hosts),
            hosts=[Host(**image_out(evolutions.expression(i)).model_dump(), id=i.id, name=names.get(i.id, ""), photos=photos_of(i.generation.evolution)) for i in hosts[:HOSTS]],
        )

    return [one(s) for s in living(db, person)]


@router.get("")
def pond(db: Database, person: Visitor) -> list[SymbiontOut]:
    return _out(db, person) if person else []


# ---- getting in


def _could(db: Session, person: Person) -> tuple[list[Individual], list[Find]]:
    """The images someone chose, and the parts of them that could get in: the popular ones, and any of a kept image. One
    that was there before does not come back by itself."""
    chosen, names = _chosen(db, person)
    before = {_kind(s) for s in db.scalars(select(Symbiont).where(Symbiont.person_id == person.id))}
    found = finds([(i.formula, i.generation.evolution_id) for i in chosen], before)
    return chosen, [f for f in found if f.popular or any(chosen[k].id in names for k in f.images)]


def _look(n: Node, origin: Individual | None) -> Node:
    return look(n, shades(read(origin.formula))) if origin else look(n)


def _add(db: Session, person: Person, n: Node, origin: Individual | None, why: Why, at: datetime, images: int = 1, evolutions: int = 1) -> Symbiont:
    new = Symbiont(person_id=person.id, formula=write(n), look=write(_look(n, origin)), image_id=origin and origin.id, why=why, images=images, evolutions=evolutions, created=at)
    db.add(new)
    return new


def _still(db: Session, person: Person) -> bool:
    """Whether no image was chosen since something last dropped in, or could have."""
    if person.stirred is None:
        return False
    since = select(Choice.id).where(Choice.person_id == person.id, Choice.kind.in_(("bred", "kept")), Choice.created > person.stirred)
    return db.scalar(since.limit(1)) is None


@router.get("/stirring")
def stirring(db: Database, person: Visitor) -> Stirring:
    if person is None or _still(db, person):
        return Stirring(room=0, proposed=[])
    chosen, found = _could(db, person)
    room = AT_ONCE if living(db, person) else AT_FIRST
    return Stirring(room=room, proposed=[Proposed(formula=write(f.part), image=image_out(_look(f.part, chosen[f.source])), popular=f.popular) for f in found[:PROPOSED]])


class Dropping(BaseModel):
    formulas: list[Text] = Field(max_length=AT_FIRST)  # the best of what was proposed, or none


@router.post("/stirring")
def drop(d: Dropping, db: Database, person: Known) -> list[SymbiontOut]:
    """Some of what was proposed drops in. What nobody uses sinks, when there are too many."""
    db.refresh(person, with_for_update=True)  # one browser after another, and the first is enough
    if _still(db, person):
        return _out(db, person)
    chosen, found = _could(db, person)
    at = now()
    wanted = {write(f.part): f for f in found}
    there = living(db, person)
    for formula in list(dict.fromkeys(d.formulas))[: AT_ONCE if there else AT_FIRST]:
        if f := wanted.get(formula):
            _add(db, person, f.part, chosen[f.source], "popular" if f.popular else "interesting", at, len(f.images), len(f.evolutions))
    db.flush()
    too_many = len(living(db, person)) - ROOM
    if too_many > 0:
        for s in sorted((s for s in there if s.why != "hand"), key=lambda s: (len(_hosts(s, chosen)), s.created))[:too_many]:
            s.gone = at
    person.stirred = at
    db.commit()
    return _out(db, person)


class Placed(BaseModel):
    text: Text
    path: PathText
    image: UUID | None = None  # the one that the formula came from


class PlacedOut(BaseModel):
    symbiont: UUID


@router.post("", status_code=201)
def put_in(p: Placed, db: Database, person: Welcome) -> PlacedOut:
    """A part that the person puts in, which only they take out."""
    origin = my_individual(db, person, p.image) if p.image else None
    try:
        n = get(readable(p.text), tuple(map(int, p.path.split("."))))
    except IndexError:
        raise refuse(422, "not_alone") from None
    if not lives_alone(n):
        raise refuse(422, "not_alone")
    same = next((s for s in living(db, person) if s.formula == write(n)), None)
    if same:
        same.why = "hand"
    else:
        same = _add(db, person, n, origin, "hand", now())
    db.commit()
    return PlacedOut(symbiont=same.id)


# ---- and out


def _mine(db: Session, person: Person, id: UUID) -> Symbiont:
    s = db.get(Symbiont, id)
    if s is None or s.person_id != person.id or s.gone:
        raise refuse(404, "symbiont_missing")
    return s


@router.get("/{id}/line")
def line(id: UUID, db: Database, person: Known) -> list[ImageOut]:
    """What a symbiont was in the ancestors of the image it came from, oldest first, then as it is."""
    s = _mine(db, person, id)
    n = part(s.formula)
    versions, i = [n], db.get(Individual, s.image_id) if s.image_id else None
    for _ in range(60):
        parents = [db.get_one(Individual, p.parent_id) for p in i.parents] if i else []
        found = next(((p, was) for p in parents if (was := earlier(versions[0], p.formula))), None)
        if found is None or len(versions) > VERSIONS:
            break
        i, was = found
        if was != versions[0]:
            versions.insert(0, was)
    colours = shades(read(s.look))
    return [image_out(look(v, colours)) for v in versions]


@router.delete("/{id}", status_code=204)
def take_out(id: UUID, db: Database, person: Known) -> None:
    _mine(db, person, id).gone = now()
    db.commit()


class Settling(BaseModel):
    image: UUID
    seed: Seed | None = None  # where it settles; another one for another place


class Settled(ImageOut):
    seed: int


def _settled(db: Session, person: Person, id: UUID, s: Settling, seed: int) -> tuple[Individual, Node, tuple[Change, ...]]:
    guest = part(_mine(db, person, id).formula)
    host = my_individual(db, person, s.image)
    root = evolutions.expression(host)
    # what it takes the place of may be all that shows the photo
    b = settle(root, guest, Random(seed), Rules(photos=used(root), keep=frozenset({"light", "colour"})))
    if b is None:
        raise refuse(409, "unsettled")
    return host, b.expression, b.changes


@router.post("/{id}/settle")
def try_out(id: UUID, s: Settling, db: Database, person: Known) -> Settled:
    """An image as it would be with a symbiont in its form. Nothing is saved yet."""
    seed = SystemRandom().randrange(2**53) if s.seed is None else s.seed
    return Settled(**image_out(_settled(db, person, id, s, seed)[1]).model_dump(), seed=seed)


class Staying(Settling):
    seed: Seed


@router.post("/{id}/settled", status_code=201)
def stay(id: UUID, s: Staying, db: Database, person: Known) -> Planted:
    """The same, as an image of its own, to be named and kept. The one it came from is as it was."""
    host, root, changes = _settled(db, person, id, s, s.seed)
    new = planted(db, person, root, photos_of(host.generation.evolution), host, changes)
    db.commit()
    return Planted(image=new.id)

