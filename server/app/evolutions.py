# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Evolutions: the server breeds and remembers, the browser draws and sorts.

A generation is about 30 candidates. The browser draws them all very small, sets the dull ones aside and says which it
shows. Until it has, the generation is unsorted, and whoever opens it sorts it.
"""

from base64 import b64decode
from collections.abc import Collection, Iterable, Sequence
from dataclasses import replace
from random import Random, SystemRandom
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Query
from pydantic import AfterValidator, BaseModel, Field, StringConstraints
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from imogene_genome import (
    CHARACTERS,
    MOTION,
    VERSION,
    Birth,
    ExpressionError,
    Motion,
    Node,
    Rule,
    Rules,
    animate,
    at_rest,
    breed,
    motion_of,
    read,
    still,
    tree,
    write,
)
from imogene_genome.breeding import Change
from imogene_genome.language import PARTS, motion, moving
from imogene_genome.language import photos as used
from imogene_genome.living import rule
from imogene_genome.pond import part

from . import criteria, naming, photos, words
from .account import Database, Known, Member, Unhurried, Visitor, Welcome
from .activity import grew
from .history import noted, now
from .criteria import Criterion
from .models import Asking, Choice, Evolution, Generation, Individual, Kept, Parentage, Person, Symbiont
from .refusals import refuse

router = APIRouter(prefix="/api", tags=["evolutions"])
BROOD = 30
FROM_PHOTO = 60  # about half of what grows from a photo no longer shows it
MOST = 300  # candidates in one generation, however often more are asked for
BOLDNESS = 0.4
SHARES = {"none": 0.0, "few": 0.12, "many": 0.35}  # of the images in a generation that take something in from the pond

Part = Literal["form", "light", "colour", "motion"]


def _some_free(keep: list[Part]) -> list[Part]:
    if set(PARTS) <= set(keep):
        raise ValueError("nothing is left to change")
    return keep


Keeps = Annotated[list[Part], Field(max_length=3), AfterValidator(_some_free)]
Fault = Literal["flat", "plain", "dark", "pale", "noisy", "lost", "twin", "spare"]
Lacking = Annotated[str, StringConstraints(pattern=r"^not:.{1,40}$")]  # not what the person looks for, and what it is instead
Seed = Annotated[int, Field(ge=0, lt=2**53)]  # what a browser can hold exactly


# ---- what goes out


class ImageOut(BaseModel):
    formula: str
    tree: list | float | dict  # what is drawn, without the motion
    motion: Motion  # how it moves, if it does: as written, or as it would


class IndividualOut(ImageOut):
    id: UUID
    generation: UUID
    evolution: UUID
    parents: list[UUID]
    changes: list[dict]
    shown: int | None
    fault: str | None


class GenerationOut(BaseModel):
    id: UUID
    parent: UUID | None
    place: int
    sorted: bool
    keep: list[Part]
    boldness: float
    images: list[IndividualOut]


Photos = tuple[UUID | None, UUID | None]  # the photo and the second one; none where there is none, or it was removed


class Stem(BaseModel):
    """One generation as the stem shows it: where it grew from, and the images chosen in it, or the first shown."""

    id: UUID
    parent: UUID | None
    place: int
    images: list[ImageOut]


class EvolutionOut(BaseModel):
    id: UUID
    name: str
    origin: str
    photos: Photos
    checks_off: list[Fault]
    look_for: str
    criteria: list[Criterion]
    photo_seen: bool
    moving: bool
    stem: list[Stem]
    generation: GenerationOut


class Glimpse(BaseModel):
    """An evolution as it stands in the garden: one image for each generation."""

    id: UUID
    name: str
    photos: Photos
    stem: list[Stem]


class KeptOut(IndividualOut):
    kept: UUID
    name: str
    photos: Photos
    filter: bool


class Family(BaseModel):
    grows: bool  # whether its evolution can be opened: not that of an image written by hand, nor one that was removed
    photos: Photos
    images: list[IndividualOut]  # the image itself, then its ancestors, nearest first
    children: list[IndividualOut]
    siblings: list[IndividualOut]


def photos_of(e: Evolution) -> Photos:
    return e.photo_id, e.photo2_id


def image_out(n: Node) -> ImageOut:
    return ImageOut(formula=write(n), tree=tree(still(n)), motion=motion_of(n))


def _image(formula: str) -> ImageOut:
    return image_out(read(formula))


def expression(i: Individual) -> Node:
    """An image as it is in its evolution. Where images move, each says how, also one born before they did."""
    n = read(i.formula)
    return moving(n, motion_of(n).node) if i.generation.evolution.moving else n


def _individual(i: Individual) -> IndividualOut:
    return IndividualOut(
        **image_out(expression(i)).model_dump(),
        id=i.id,
        generation=i.generation_id,
        evolution=i.generation.evolution_id,
        parents=[p.parent_id for p in i.parents],
        changes=i.changes,
        shown=i.shown,
        fault=i.fault,
    )


def _pictures(formulas: Iterable[str]) -> set[str]:
    """Formulas without their motions: two images that only move differently are the same one."""
    return {write(still(read(f))) for f in formulas}


def _live(brood: Sequence[Birth], parents: Sequence[Node], seed: int, moves: bool, boldness: float = BOLDNESS, keep: Collection[str] = ()) -> list[Birth]:
    """A brood as it is stored: each image with its motion where images move."""
    return animate(brood, parents, Random(seed), boldness, keep) if moves else at_rest(brood, parents)


def _shown(images: Sequence[Individual]) -> list[Individual]:
    return sorted((i for i in images if i.shown is not None), key=lambda i: i.shown or 0)


def _generation(g: Generation) -> GenerationOut:
    return GenerationOut(
        id=g.id,
        parent=g.parent_id,
        place=g.place,
        sorted=g.sorted is not None,
        keep=g.keep,
        boldness=g.boldness,
        images=[_individual(i) for i in g.individuals],
    )


def _stems(db: Session, evolutions: Sequence[Evolution]) -> dict[UUID, list[Stem]]:
    """Every generation of some evolutions, in the order they were bred."""
    ids = [e.id for e in evolutions]
    chosen: dict[UUID, list[ImageOut]] = {}
    picked = select(Individual).join(Choice).where(Choice.kind == "bred")
    for i in db.scalars(picked.join(Generation).where(Generation.evolution_id.in_(ids)).order_by(Individual.place).distinct()):
        chosen.setdefault(i.generation_id, []).append(_image(i.formula))
    fallback = select(Individual).join(Generation).where(Generation.evolution_id.in_(ids), Individual.shown == 0)
    for i in db.scalars(fallback):
        if i.generation_id not in chosen:
            chosen[i.generation_id] = [_image(i.formula)]
    stems: dict[UUID, list[Stem]] = {id: [] for id in ids}
    for g in db.scalars(select(Generation).where(Generation.evolution_id.in_(ids)).order_by(Generation.place)):
        stems[g.evolution_id].append(Stem(id=g.id, parent=g.parent_id, place=g.place, images=chosen.get(g.id, [])))
    return stems


def _evolution(db: Session, e: Evolution, g: Generation) -> EvolutionOut:
    return EvolutionOut(
        id=e.id,
        name=e.name,
        origin=e.origin,
        photos=photos_of(e),
        checks_off=e.checks_off,
        look_for=e.look_for,
        criteria=e.criteria,
        photo_seen=e.photo_seen,
        moving=e.moving,
        stem=_stems(db, [e])[e.id],
        generation=_generation(g),
    )


# ---- who may see what


def _mine(db: Session, person: Person, id: UUID) -> Evolution:
    e = db.get(Evolution, id)
    if e is None or e.person_id != person.id or e.removed:
        raise refuse(404, "evolution_missing")
    return e


def _my_generation(db: Session, person: Person, id: UUID, lock: bool = False) -> Generation:
    g = db.get(Generation, id, with_for_update=lock)
    if g is None:
        raise refuse(404, "evolution_missing")
    _mine(db, person, g.evolution_id)
    return g


def my_individual(db: Session, person: Person, id: UUID) -> Individual:
    """Any image of the person's own, also from an evolution they removed: a kept image may descend from it."""
    i = db.get(Individual, id)
    if i is None or i.generation.evolution.person_id != person.id:
        raise refuse(404, "image_missing")
    return i


# ---- starting


class Beginning(BaseModel):
    """What an evolution grows from. With the seed, it always gives the same first images."""

    origin: Literal["chance", "words", "photo", "kept", "formula"]
    character: str = "everything"
    photos: list[UUID] = Field([], max_length=2)
    asking: UUID | None = None  # what was described in words
    image: UUID | None = None  # a kept image, or the one a formula came from
    mate: UUID | None = None  # another kept image, to cross it with
    formula: str = Field("", max_length=20_000)
    moving: bool | None = None  # whether its images move; if nothing is said, as the image it grows from
    pond: Literal["none", "few", "many"] = "few"  # how many take something in from it
    symbionts: list[UUID] | None = Field(None, max_length=100)  # what was in it, if the images were shown before
    seed: Seed | None = None


class FirstOut(BaseModel):
    seed: int
    source: ImageOut | None
    images: list[ImageOut]  # their motions are those they have if they are to move
    symbionts: list[UUID]  # what was in the pond, for the same images to begin the evolution


class Shown(BaseModel):
    shown: list[int] = Field(max_length=MOST)  # places of the images in the pool, in order
    aside: dict[int, Fault | Lacking] = {}


class BeginningShown(Beginning, Shown):
    seed: Seed


def mistake(e: ExpressionError) -> dict:
    """What is wrong with a formula, and where, for the screens to say."""
    return {"message": str(e), "mistake": e.code, "about": e.about, "at": e.at, "nearest": e.nearest}


def _size(photos: int) -> int:
    return FROM_PHOTO if photos else BROOD


def _sown(formulas: Sequence[Node], seed: int, rules: Rules, known: Collection[str] = (), parents: int = 0) -> list[Birth]:
    """Images from formulas written for some words: these, then what they give, all children of the same parents."""
    new = [f for f in formulas if write(f) not in known]
    children = [b.expression for b in breed(formulas, _size(rules.photos) - len(new), Random(seed), rules)]
    return [Birth(x, tuple(range(parents))) for x in (*new, *(c for c in children if write(c) not in known))]


def _pond(db: Session, person: UUID | None, ids: Collection[UUID] | None = None) -> list[Symbiont]:
    """What waits in someone's pond, or what did when some first images were shown."""
    if person is None:
        return []
    mine = select(Symbiont).where(Symbiont.person_id == person)
    mine = mine.where(Symbiont.gone.is_(None)) if ids is None else mine.where(Symbiont.id.in_(ids))
    return list(db.scalars(mine.order_by(Symbiont.created, Symbiont.id)))


def guest(s: Symbiont) -> Node | Rule:
    """A symbiont as an image can take it in."""
    return part(s.formula) if s.sort == "pattern" else rule(s.formula, s.urge)


def _meeting(pond: Sequence[Symbiont], how: str) -> dict:
    """The rules by which a brood takes something in."""
    return {"pond": tuple((guest(s), 1.0) for s in pond), "share": SHARES[how]}


def _first(db: Session, person: Person | None, b: Beginning, seed: int, pond: Sequence[Symbiont]) -> tuple[list[Node], list[Birth]]:
    """What the images grow from, if there is something, and the images."""
    genes: dict | None = None
    sources: list[Node] = []
    if b.origin == "chance":
        if b.character not in CHARACTERS:
            raise refuse(422, "character_unknown")
        genes = CHARACTERS[b.character]
    elif b.origin == "words":
        return [], _sown(words.imagined(db, person, b.asking), seed, Rules(boldness=BOLDNESS))
    elif b.origin == "photo":
        for photo in b.photos if person else ():
            photos.mine(db, person, photo)
    elif b.origin == "kept":
        if person is None or b.image is None:
            raise refuse(404, "image_missing")
        sources = [read(my_individual(db, person, i).formula) for i in (b.image, b.mate) if i]
    else:
        try:
            sources = [read(b.formula)]
        except ExpressionError as e:
            raise refuse(422, "formula", **mistake(e)) from None
    count = max(1, len(b.photos)) if b.origin == "photo" else max(map(used, sources), default=0)
    rules = Rules(photos=count, genes=genes, boldness=BOLDNESS, **({} if count else _meeting(pond, b.pond)))
    return sources, breed(sources, _size(count), Random(seed), rules)


class Wish(BaseModel):
    text: str = Field(min_length=1, max_length=300)
    images: list[UUID] = Field([], max_length=12)  # to change; none to begin
    keep: Keeps = []


class WishOut(BaseModel):
    id: UUID


@router.post("/words", status_code=201)
def imagine(w: Wish, db: Database, person: Member) -> WishOut:
    """Formulas written for some words, before anything grows from them."""
    parents = [read(my_individual(db, person, i).formula) for i in w.images]
    wish = WishOut(id=words.imagine(db, person, w.text, parents, w.keep if parents else ()))
    if not parents:
        noted(db, person, "words")
        db.commit()
    return wish


@router.post("/first", dependencies=[Unhurried])
def first_images(b: Beginning, db: Database, person: Visitor) -> FirstOut:
    """The first images, before anything is saved."""
    seed = SystemRandom().randrange(2**53) if b.seed is None else b.seed
    pond = _pond(db, person and person.id, b.symbionts)
    sources, brood = _first(db, person, b, seed, pond)
    rest, live = (_live(brood, sources, seed, moves) for moves in (False, True))
    return FirstOut(
        seed=seed,
        source=image_out(sources[0]) if sources else None,
        images=[image_out(r.expression).model_copy(update={"motion": motion_of(x.expression)}) for r, x in zip(rest, live)],
        symbionts=[s.id for s in pond],
    )


@router.get("/characters")
def characters() -> list[str]:
    return list(CHARACTERS)


def ancestor(db: Session, e: Evolution, source: Node, seed: int, came: Individual | None, changes: tuple[Change, ...] = ()) -> Individual:
    """A first generation of one image: a formula someone wrote, after another image if it came from one."""
    g = Generation(evolution_id=e.id, place=0, seed=seed, keep=[], boldness=BOLDNESS, sorted=now())
    db.add(g)
    db.flush()
    root = _add(db, g, [Birth(source, (0,) if came else (), changes)], [came] if came else [])[0]
    root.shown = 0
    return root


def planted(db: Session, person: Person, source: Node, pair: Photos, came: Individual | None = None, changes: tuple[Change, ...] = ()) -> Individual:
    """An image of its own. It begins an evolution only when something is bred from it, so until then its own stays out
    of the garden."""
    one, two = pair
    e = Evolution(person_id=person.id, origin="formula", photo_id=one, photo2_id=two, checks_off=[], removed=now())
    db.add(e)
    db.flush()
    return ancestor(db, e, source, SystemRandom().randrange(2**53), came, changes)


@router.post("/evolutions", status_code=201, dependencies=[Unhurried])
def begin(b: BeginningShown, db: Database, person: Welcome) -> EvolutionOut:
    sources, brood = _first(db, person, b, b.seed, _pond(db, person.id, b.symbionts))
    chosen: list[UUID | None] = [*b.photos]
    roots: list[Individual] = []
    if b.origin == "kept":
        roots = [my_individual(db, person, i) for i in (b.image, b.mate) if i]
        pairs = [photos_of(r.generation.evolution) for r in roots]
        chosen = chosen or [*next((p for p in pairs if any(p)), ())]
    for photo in filter(None, chosen):
        photos.mine(db, person, photo)
    one, two = [*chosen, None, None][:2]
    e = Evolution(person_id=person.id, origin=b.origin, character=b.character, photo_id=one, photo2_id=two, checks_off=[], pond=b.pond)
    e.moving = b.moving if b.moving is not None else any(motion(s) for s in sources)
    db.add(e)
    db.flush()
    if b.origin == "formula":
        # what the person wrote is the first ancestor
        root = ancestor(db, e, sources[0], b.seed, my_individual(db, person, b.image) if b.image else None)
        db.add(Choice(person_id=person.id, individual_id=root.id, kind="bred"))
        roots = [root]
    parent = roots[0].generation_id if b.origin == "formula" else None
    g = Generation(evolution_id=e.id, parent_id=parent, place=1 if parent else 0, seed=b.seed, keep=[], boldness=BOLDNESS)
    g.asking_id = b.asking if b.origin == "words" else None
    db.add(g)
    db.flush()
    _add(db, g, _live(brood, sources, b.seed, e.moving), roots)
    _sort(g, b)
    grew(db, person)
    if b.origin != "words":  # which was noted when they were written
        noted(db, person, "again" if b.origin == "kept" else b.origin)
    db.commit()
    return _evolution(db, e, g)


# ---- breeding


def _taken(db: Session, person: UUID, brood: Sequence[Birth], parents: Sequence[Individual]) -> list[list[str]]:
    """The body shapes and behaviours that each has from the pond, taken in at its birth or by an ancestor. A pattern is known
    again by itself, but these are made of the image that they live in."""
    met = [{c.after for c in b.changes if c.what == "settled"} for b in brood]
    known: dict[str, str] = {}
    if any(met):
        mine = select(Symbiont).where(Symbiont.person_id == person, Symbiont.sort != "pattern", Symbiont.formula.in_(set().union(*met)))
        known = {s.formula: str(s.id) for s in db.scalars(mine.order_by(Symbiont.created))}
    return [sorted({*(t for p in b.parents for t in parents[p].taken), *(known[f] for f in new if f in known)}) for b, new in zip(brood, met)]


def _add(db: Session, g: Generation, brood: Sequence[Birth], parents: Sequence[Individual]) -> list[Individual]:
    start = len(g.individuals)
    taken = _taken(db, db.get_one(Evolution, g.evolution_id).person_id, brood, parents)
    new = [
        Individual(
            place=start + k,
            formula=write(b.expression),
            version=VERSION,
            changes=[vars(c) for c in b.changes],
            taken=taken[k],
            parents=[Parentage(place=n, parent_id=parents[p].id) for n, p in enumerate(b.parents)],
        )
        for k, b in enumerate(brood)
    ]
    g.individuals.extend(new)
    db.flush()
    return new


def _sort(g: Generation, s: Shown) -> None:
    images = {i.place: i for i in g.individuals}
    if len(set(s.shown)) != len(s.shown) or not {*s.shown, *s.aside} <= images.keys():
        raise refuse(422, "image_missing")
    for place, i in images.items():
        i.shown = s.shown.index(place) if place in s.shown else None
        i.fault = None if place in s.shown else s.aside.get(place)
    g.sorted = now()


def _brood(
    db: Session, e: Evolution, g: Generation, parents: Sequence[Individual], seed: int, known: Collection[str] = ()
) -> list[Birth]:
    """Candidates for a generation: children of some images, without the pictures already known."""
    nodes = [read(p.formula) for p in parents]
    count = 2 if e.photo2_id else max([int(e.origin == "photo"), *map(used, nodes)])
    rules = Rules(photos=count, keep=frozenset(g.keep) - {MOTION}, genes=CHARACTERS.get(e.character), boldness=g.boldness)
    if e.pond != "none" and not count:  # a photo must stay to be seen
        rules = replace(rules, **_meeting(_pond(db, e.person_id), e.pond))
    if g.asking_id:
        brood = _sown([read(f) for f in db.get_one(Asking, g.asking_id).formulas], seed, rules, known, len(parents))
    else:
        brood = [b for b in breed(nodes, _size(count), Random(seed), rules) if write(b.expression) not in known]
    return _live(brood, nodes, seed, e.moving, g.boldness, g.keep)


class Breeding(BaseModel):
    chosen: list[UUID] = Field(min_length=1, max_length=MOST)
    keep: Keeps = []
    boldness: float = Field(BOLDNESS, ge=0, le=1)
    asking: UUID | None = None  # how they should change, in words


@router.post("/generations/{id}/breed", status_code=201, dependencies=[Unhurried])
def breed_generation(id: UUID, b: Breeding, db: Database, person: Known) -> EvolutionOut:
    g = _my_generation(db, person, id)
    e = db.get(Evolution, g.evolution_id, with_for_update=True)
    assert e
    images = {i.id: i for i in g.individuals if i.shown is not None}
    if not set(b.chosen) <= images.keys():
        raise refuse(422, "image_missing")
    parents = [images[i] for i in dict.fromkeys(b.chosen)]
    if b.asking:
        words.imagined(db, person, b.asking)
    db.add_all(Choice(person_id=person.id, individual_id=p.id, kind="bred") for p in parents)
    noted(db, person, "bred")
    return _grow(db, e, Generation(parent_id=g.id, keep=b.keep, boldness=b.boldness, asking_id=b.asking), parents)


def _grow(
    db: Session, e: Evolution, new: Generation, parents: Sequence[Individual], known: Collection[str] = ()
) -> EvolutionOut:
    place = db.scalar(select(func.max(Generation.place)).where(Generation.evolution_id == e.id)) or 0
    new.evolution_id, new.place, new.seed = e.id, place + 1, SystemRandom().randrange(2**53)
    db.add(new)
    db.flush()
    _add(db, new, _brood(db, e, new, parents, new.seed, known), parents)
    grew(db, db.get_one(Person, e.person_id))
    db.commit()
    return _evolution(db, e, new)


def _parents(db: Session, g: Generation) -> list[Individual]:
    return [db.get_one(Individual, i) for i in dict.fromkeys(p.parent_id for i in g.individuals for p in i.parents)]


@router.post("/generations/{id}/again", status_code=201, dependencies=[Unhurried])
def again(id: UUID, db: Database, person: Known) -> EvolutionOut:
    """Other images from the same parents, or from chance as these were, when none of them pleases. These stay beside."""
    g = _my_generation(db, person, id)
    e = db.get(Evolution, g.evolution_id, with_for_update=True)
    assert e
    known = _pictures(db.scalars(select(Individual.formula).join(Generation).where(Generation.evolution_id == e.id)))
    return _grow(db, e, Generation(parent_id=g.parent_id, keep=g.keep, boldness=g.boldness, asking_id=g.asking_id), _parents(db, g), known)


@router.post("/generations/{id}/more", dependencies=[Unhurried])
def more(id: UUID, db: Database, person: Known) -> GenerationOut:
    """More candidates, when too few were worth showing."""
    g = _my_generation(db, person, id, lock=True)
    if len(g.individuals) + FROM_PHOTO > MOST:
        raise refuse(409, "enough")
    e = g.evolution
    parents = _parents(db, g)
    known = _pictures(i.formula for i in g.individuals)
    _add(db, g, _brood(db, e, g, parents, g.seed + len(g.individuals), known), parents)
    db.commit()
    return _generation(g)


@router.put("/generations/{id}/shown")
def sort(id: UUID, s: Shown, db: Database, person: Known) -> GenerationOut:
    g = _my_generation(db, person, id, lock=True)
    _sort(g, s)
    db.commit()
    return _generation(g)


def _jpeg(data: str) -> str:
    if not b64decode(data, validate=True).startswith(b"\xff\xd8\xff"):
        raise ValueError("not a JPEG image")
    return data


Jpeg = Annotated[str, Field(max_length=200_000), AfterValidator(_jpeg)]


class Looking(BaseModel):
    images: dict[int, Jpeg] = Field(min_length=1, max_length=FROM_PHOTO)  # small pictures of candidates, by their place


@router.post("/generations/{id}/marks")
def marks(id: UUID, s: Looking, db: Database, person: Member) -> dict[int, dict[str, float]]:
    """How far candidates are what the person looks for, where that needs an eye. The browser sorts with it."""
    g = _my_generation(db, person, id)
    e = g.evolution
    formulas = {i.place: i.formula for i in g.individuals}
    if not s.images.keys() <= formulas.keys():
        raise refuse(422, "image_missing")
    if not e.photo_seen and any(used(read(formulas[place])) for place in s.images):
        raise refuse(409, "photo_unseen")
    names = [c.name for c in map(Criterion.model_validate, e.criteria) if c.measure is None]
    return criteria.mark(db, person, names, s.images) if names else {}


@router.post("/images/{id}/put-back")
def put_back(id: UUID, db: Database, person: Known) -> GenerationOut:
    """Show an image that was set aside, after the others. That it was missed is worth remembering."""
    g = _my_generation(db, person, my_individual(db, person, id).generation_id, lock=True)
    i = next(i for i in g.individuals if i.id == id)
    if i.shown is None:
        i.shown = max((x.shown for x in g.individuals if x.shown is not None), default=-1) + 1
        i.fault = None
        db.add(Choice(person_id=person.id, individual_id=i.id, kind="put back"))
    db.commit()
    return _generation(g)


# ---- the garden


@router.get("/evolutions")
def garden(db: Database, person: Visitor) -> list[Glimpse]:
    if person is None:
        return []
    mine = select(Evolution).where(Evolution.person_id == person.id, Evolution.removed.is_(None))
    found = db.scalars(mine.order_by(Evolution.created.desc())).all()
    stems = _stems(db, found)
    first = lambda s: s.model_copy(update={"images": s.images[:1]})
    return [Glimpse(id=e.id, name=e.name, photos=photos_of(e), stem=[first(s) for s in stems[e.id]]) for e in found]


def _latest(db: Session, e: Evolution) -> Generation:
    latest = select(Generation).where(Generation.evolution_id == e.id).order_by(Generation.place.desc()).limit(1)
    return db.scalars(latest.options(selectinload(Generation.individuals))).one()


@router.get("/evolutions/{id}")
def open_evolution(id: UUID, db: Database, person: Known, generation: Annotated[UUID | None, Query()] = None) -> EvolutionOut:
    e = _mine(db, person, id)
    g = _my_generation(db, person, generation) if generation else _latest(db, e)
    if g.evolution_id != e.id:
        raise refuse(404, "evolution_missing")
    return _evolution(db, e, g)


class EvolutionChange(BaseModel):
    name: str | None = Field(None, max_length=60)
    checks_off: list[Fault] | None = None
    criteria: list[Criterion] | None = Field(None, max_length=criteria.MOST)  # corrected by the person
    photo_seen: bool | None = None
    moving: bool | None = None


@router.patch("/evolutions/{id}", status_code=204)
def change(id: UUID, c: EvolutionChange, db: Database, person: Known) -> None:
    e = _mine(db, person, id)
    if c.name is not None:
        e.name = c.name.strip()
    if c.checks_off is not None:
        e.checks_off = c.checks_off
    if c.criteria is not None:
        e.criteria = [x.model_dump() for x in c.criteria]
    if c.photo_seen is not None:
        e.photo_seen = c.photo_seen
    if c.moving is not None:
        e.moving = c.moving
    db.commit()


class LookFor(BaseModel):
    text: str = Field(max_length=300)


class LookForOut(BaseModel):
    look_for: str
    criteria: list[Criterion]


@router.put("/evolutions/{id}/look-for")
def look_for(id: UUID, w: LookFor, db: Database, person: Member) -> LookForOut:
    """What the person looks for, in words, and how it is understood. It holds from the next generation on."""
    e = _mine(db, person, id)
    said = w.text.strip()
    if said != e.look_for or not e.criteria:
        found = criteria.read(db, person, said) if said else []
        always = {c["name"].lower() for c in e.criteria if c["always"]}
        e.criteria = [c.model_copy(update={"always": c.name.lower() in always}).model_dump() for c in found]
        e.look_for = said
        if said:
            noted(db, person, "looked for")
        db.commit()
    return LookForOut(look_for=e.look_for, criteria=e.criteria)


@router.delete("/evolutions/{id}", status_code=204)
def remove(id: UUID, db: Database, person: Known) -> None:
    _mine(db, person, id).removed = now()
    db.commit()


# ---- one image


@router.get("/images/{id}/family")
def family(id: UUID, db: Database, person: Known) -> Family:
    """An image, all it descends from, what it gave, and what was shown beside it."""
    root = my_individual(db, person, id)
    images, layer = {root.id: root}, [root]
    while layer and len(images) < 500:
        ids = dict.fromkeys(p.parent_id for i in layer for p in i.parents if p.parent_id not in images)
        layer = [db.get_one(Individual, i) for i in ids]
        images.update((i.id, i) for i in layer)
    born = select(Individual).join(Parentage, Parentage.child_id == Individual.id)
    children = db.scalars(born.where(Parentage.parent_id == id, Individual.shown.is_not(None)).order_by(Individual.shown))
    return Family(
        grows=root.generation.evolution.removed is None,
        photos=photos_of(root.generation.evolution),
        images=[_individual(i) for i in images.values()],
        children=[_individual(i) for i in children.unique()][:24],
        siblings=[_individual(i) for i in _shown(root.generation.individuals) if i.id != id],
    )


class Naming(BaseModel):
    language: naming.Language
    picture: Jpeg


class Grown(BaseModel):
    formula: str = Field(max_length=20_000)


class GrownOut(BaseModel):
    image: UUID


@router.post("/images", status_code=201)
def make_mine(g: Grown, db: Database, person: Member) -> GrownOut:
    """An image of the person's own from a formula: one of Imogene's that they want to do something with."""
    try:
        source = read(g.formula)
    except ExpressionError as e:
        raise refuse(422, "formula", **mistake(e)) from None
    root = planted(db, person, source, (None, None))
    db.commit()
    return GrownOut(image=root.id)


class Named(BaseModel):
    name: str  # empty when there is none


@router.post("/images/{id}/name")
def name(id: UUID, n: Naming, db: Database, person: Member) -> Named:
    """A name to propose, from what the image evokes. One made from a photo is never shown to Claude for this."""
    i = my_individual(db, person, id)
    if used(read(i.formula)):
        raise refuse(409, "photo_unseen")
    return Named(name=naming.evoke(db, person, i.id, n.language, n.picture))


class Keeping(BaseModel):
    image: UUID
    name: str = Field("", max_length=60)


def my_kept(db: Session, person: Person, id: UUID) -> Kept:
    found = db.get(Kept, id)
    if found is None or found.person_id != person.id:
        raise refuse(404, "image_missing")
    return found


def _kept(k: Kept) -> KeptOut:
    i = _individual(k.individual)
    mine = photos_of(k.individual.generation.evolution)
    return KeptOut(**i.model_dump(), kept=k.id, name=k.name, photos=mine, filter=used(read(i.formula)) > 0)


@router.get("/kept")
def list_kept(db: Database, person: Visitor) -> list[KeptOut]:
    if person is None:
        return []
    return [_kept(k) for k in db.scalars(select(Kept).where(Kept.person_id == person.id).order_by(Kept.created.desc()))]


@router.put("/kept")
def keep(k: Keeping, db: Database, person: Member) -> KeptOut:
    """Keep an image, or rename one already kept."""
    i = my_individual(db, person, k.image)
    found = db.scalar(select(Kept).where(Kept.person_id == person.id, Kept.individual_id == i.id))
    if found is None:
        found = Kept(person_id=person.id, individual_id=i.id)
        db.add_all([found, Choice(person_id=person.id, individual_id=i.id, kind="kept")])
        noted(db, person, "kept")
    found.name = k.name.strip()
    db.commit()
    return _kept(found)


@router.put("/photos/{id}/kept")
def keep_photo(id: UUID, db: Database, person: Member) -> KeptOut:
    """Keep a photo as it is, to be worn: once, however often it is asked."""
    photos.mine(db, person, id)
    found = db.scalar(select(Kept).where(Kept.person_id == person.id, Kept.individual_id.in_(photos.plain(id))))
    if found is None:
        found = Kept(person_id=person.id, individual_id=planted(db, person, read(photos.PLAIN), (id, None)).id, name="")
        db.add(found)
        db.commit()
    return _kept(found)


@router.delete("/kept/{id}", status_code=204)
def let_go(id: UUID, db: Database, person: Member) -> None:
    db.delete(my_kept(db, person, id))
    db.commit()
