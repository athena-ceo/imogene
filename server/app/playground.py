# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The gene library and the playground, where a formula is written by hand or piece by piece.

What is being written is kept here at every change, also while it cannot be read. Each step is a row, so that undoing
is going back to the row before, from any computer.
"""

from functools import cache
from random import SystemRandom
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from imogene_genome import FAMILIES, SAMPLES, ExpressionError, Node, offers, parse, shown, write
from imogene_genome.language import get

from . import photos
from .account import Admitted, Database, Known, Visitor, Welcome
from .evolutions import ImageOut, Photos, ancestor, expression, image_out, mistake, my_individual, now
from .models import Draft, Evolution, Person
from .refusals import refuse

router = APIRouter(prefix="/api/playground", tags=["playground"], dependencies=[Admitted])
STEPS = 100  # how far back one can go
START = (
    "(image (form (at (add (shell 2.6 24 3) (mul (noise 1.6 12) 0.4)) (swirl here (noise 1.1 3)))) "
    "(light (relief form 0.6 2)) (colour (palette form midnightblue coral peachpuff)))"
)
Text = Annotated[str, Field(max_length=20_000)]
PathText = Annotated[str, StringConstraints(pattern=r"^\d{1,2}(\.\d{1,2}){0,30}$")]  # the way to a part: 0.0.1


def _written(path: tuple[int, ...]) -> str:
    return ".".join(map(str, path))


class ReadingOut(ImageOut):
    """What a text says, and where each part of it stands, from one character to another."""

    places: dict[str, tuple[int, int]]


class DraftOut(BaseModel):
    text: str
    photos: Photos
    image: UUID | None  # the one it came from
    undo: bool
    reading: ReadingOut | None
    mistake: dict | None


def _reading(text: str) -> ReadingOut:
    r = parse(text)
    return ReadingOut(**image_out(r.node).model_dump(), places={_written(p): at for p, at in r.places.items()})


# ---- the gene library


class Sample(ReadingOut):
    gene: str
    path: str  # where the gene is in it


class FamilyOut(BaseModel):
    name: str
    genes: list[Sample]


@router.get("/genes")
@cache
def genes() -> list[FamilyOut]:
    """Every gene that can be shown, by family, each with an image."""
    sample = lambda gene, n: Sample(**_reading(write(n)).model_dump(), gene=gene, path=_written(shown(gene, n)))
    return [FamilyOut(name=name, genes=[sample(g, SAMPLES[g]) for g in family]) for name, family in FAMILIES.items()]


# ---- the playground


def _steps(db: Session, person: Person, count: int) -> list[Draft]:
    """The last steps, latest first."""
    return list(db.scalars(select(Draft).where(Draft.person_id == person.id).order_by(Draft.id.desc()).limit(count)))


def _out(steps: list[Draft]) -> DraftOut:
    d = steps[0] if steps else Draft(text=START)
    out = DraftOut(text=d.text, photos=(d.photo_id, d.photo2_id), image=d.image_id, undo=len(steps) > 1, reading=None, mistake=None)
    try:
        out.reading = _reading(d.text)
    except ExpressionError as e:
        out.mistake = mistake(e)
    return out


def _step(db: Session, person: Person, new: Draft) -> None:
    """One more step, after the start if it is the first."""
    if not _steps(db, person, 1):
        db.add(Draft(person_id=person.id, text=START))
        db.flush()
    new.person_id = person.id
    db.add(new)
    db.flush()
    old = select(Draft.id).where(Draft.person_id == person.id).order_by(Draft.id.desc()).offset(STEPS)
    db.execute(delete(Draft).where(Draft.id.in_(old)))


@router.get("")
def look(db: Database, person: Visitor) -> DraftOut:
    return _out(_steps(db, person, 2) if person else [])


class Writing(BaseModel):
    text: Text
    photos: Photos | None = None  # none to go on with the same
    image: UUID | None = None
    step: bool = True  # whether undoing comes back to what was there before; otherwise it goes on from the last change


@router.put("")
def change(w: Writing, db: Database, person: Welcome) -> DraftOut:
    for photo in filter(None, w.photos or ()):
        photos.mine(db, person, photo)
    if w.image:
        my_individual(db, person, w.image)
    last = next(iter(_steps(db, person, 1)), None)
    one, two = w.photos or ((last.photo_id, last.photo2_id) if last else (None, None))
    if last is None or w.step:
        _step(db, person, Draft(text=w.text, photo_id=one, photo2_id=two, image_id=w.image))
    else:
        last.text, last.photo_id, last.photo2_id, last.image_id = w.text, one, two, w.image
    db.commit()
    return _out(_steps(db, person, 2))


@router.post("/images/{id}")
def take(id: UUID, db: Database, person: Known) -> DraftOut:
    """Go on from an image of one's own."""
    i = my_individual(db, person, id)
    e = i.generation.evolution
    _step(db, person, Draft(text=write(expression(i)), photo_id=e.photo_id, photo2_id=e.photo2_id, image_id=i.id))
    db.commit()
    return _out(_steps(db, person, 2))


@router.post("/undo")
def undo(db: Database, person: Known) -> DraftOut:
    steps = _steps(db, person, 3)
    if len(steps) > 1:
        db.delete(steps.pop(0))
        db.commit()
    return _out(steps)


class Place(BaseModel):
    text: Text
    path: PathText
    around: bool = False


class Offer(ImageOut):
    gene: str


def _read(text: str) -> Node:
    try:
        return parse(text).node
    except ExpressionError as e:
        raise refuse(422, "formula", **mistake(e)) from None


@router.post("/offers")
def offered(p: Place) -> list[Offer]:
    """The genes that fit at a place in a formula, each as the whole image it would give."""
    root, path = _read(p.text), tuple(map(int, p.path.split(".")))
    try:
        get(root, path)
    except IndexError:
        raise refuse(422, "formula", message="There is nothing at this place.") from None
    return [Offer(gene=gene, **image_out(n).model_dump()) for gene, n in offers(root, path, p.around)]


class Planted(BaseModel):
    image: UUID


@router.post("/keep", status_code=201)
def keep(db: Database, person: Welcome) -> Planted:
    """Make an image of what is written, to be named and kept. It begins an evolution only when something is bred from
    it, so until then its own stays out of the garden."""
    d = next(iter(_steps(db, person, 1)), None) or Draft(text=START)
    source = _read(d.text)
    e = Evolution(person_id=person.id, origin="formula", photo_id=d.photo_id, photo2_id=d.photo2_id, checks_off=[], removed=now())
    db.add(e)
    db.flush()
    came = my_individual(db, person, d.image_id) if d.image_id else None
    root = ancestor(db, e, source, SystemRandom().randrange(2**53), came)
    db.commit()
    return Planted(image=root.id)
