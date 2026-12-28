# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""How far someone has come, from a first image to an island of their own: the latest of each, for the page where Imogene
opens and for its menu. Everything here is read where it is kept; nothing is stored about the journey itself."""

from uuid import UUID

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from . import photos
from .account import Admitted, Database, Visitor
from .creatures import CreatureOut, Skin, creature_out, skin_of
from .evolutions import ImageOut, Photos, expression, image_out, photos_of
from .life import Told
from .models import Chapter, Coat, Creature, Evolution, Generation, Homecoming, Individual, Island, Kept, Landing, Life, Person, Snapshot

router = APIRouter(prefix="/api/journey", tags=["journey"], dependencies=[Admitted])


class LatestImage(ImageOut):
    id: UUID
    evolution: UUID
    photos: Photos


class LatestCreature(CreatureOut):
    wears: str = ""  # what the image it wears is called, if the person kept it
    photo: bool = False  # whether that is a photo as it is, which has no name


class Changed(BaseModel):
    """A family of the island most of which no longer wears the image that it came ashore in."""

    line: int
    name: str
    founder: str | None
    skin: Skin
    wears: str = ""  # what that image is called


class Journey(BaseModel):
    image: LatestImage | None = None  # the last one kept, or before any is, the first of the last ones grown
    kept: int = 0
    creature: LatestCreature | None = None  # the last one that is theirs: dressed in an image of their own, or else bred
    shaped: bool = False  # whether they chose the land of their island
    alive: bool = False  # whether creatures of theirs went to live on it
    changed: Changed | None = None  # the largest family with a pattern that has not come home
    home: LatestImage | None = None  # the last image that came home from the island, and how many did
    homes: int = 0
    portrait: UUID | None = None  # the last one in their album
    portraits: int = 0


def _image(i: Individual | None) -> LatestImage | None:
    return i and LatestImage(**image_out(expression(i)).model_dump(), id=i.id, evolution=i.generation.evolution_id, photos=photos_of(i.generation.evolution))


def _changed(db: Session, person: Person) -> Changed | None:
    page = db.scalar(select(Chapter.page).where(Chapter.person_id == person.id).order_by(Chapter.tick.desc()).limit(1))
    many = {lead.kind: lead.many for lead in Told.model_validate(page or {}).census.skins.values()}
    coats = db.scalars(select(Coat).where(Coat.person_id == person.id, Coat.kind.in_(many), Coat.image_id.is_(None))).all()
    if not coats:
        return None
    line = max(coats, key=lambda c: many[c.kind]).line
    ashore = select(Landing, Creature).join(Creature, Creature.id == Landing.creature_id).where(Landing.person_id == person.id, Landing.line == line)
    came, who = db.execute(ashore.order_by(Landing.id).limit(1)).one()
    return Changed(line=line, name=who.name, founder=who.founder, skin=skin_of(came), wears=_called(db, person, came.skin_id))


def _called(db: Session, person: Person, image: UUID | None) -> str:
    """What the person calls one of their images, if they kept it."""
    return db.scalar(select(Kept.name).where(Kept.person_id == person.id, Kept.individual_id == image)) or "" if image else ""


@router.get("", response_model_exclude_none=True)
def journey(db: Database, person: Visitor) -> Journey:
    if person is None:
        return Journey()
    grown = select(Individual).join(Generation).join(Evolution).where(Evolution.person_id == person.id)
    # a photo kept as it is, only to be worn, is not an image that they grew
    mine = select(Individual).join(Kept).where(Kept.person_id == person.id, Individual.formula != photos.PLAIN)
    last_kept = mine.order_by(Kept.created.desc(), Kept.id)
    last_grown = grown.where(Evolution.removed.is_(None), Individual.shown == 0).order_by(Evolution.created.desc(), Generation.place.desc())
    image = db.scalar(last_kept.limit(1)) or db.scalar(last_grown.limit(1))
    theirs = select(Creature).where(Creature.person_id == person.id, Creature.kept.is_not(None))
    # those that everyone begins with are remembered as soon as they have young, which does not make them the person's own
    theirs = theirs.where(or_(Creature.skin_id.is_not(None), Creature.founder.is_(None)))
    creature = db.scalar(theirs.order_by(Creature.skin_id.is_(None), Creature.created.desc(), Creature.id).limit(1))
    skin = creature and creature.skin_id and db.get(Individual, creature.skin_id)
    homes = select(Individual).join(Homecoming, Homecoming.image_id == Individual.id).join(Kept, Kept.individual_id == Homecoming.image_id).where(Homecoming.person_id == person.id, Kept.person_id == person.id)
    portraits = select(Snapshot.id).where(Snapshot.person_id == person.id)
    return Journey(
        image=_image(image),
        kept=db.scalar(select(func.count()).select_from(mine.subquery())) or 0,
        creature=creature and LatestCreature(**creature_out(creature).model_dump(), wears=_called(db, person, creature.skin_id), photo=bool(skin) and skin.formula == photos.PLAIN),
        shaped=db.get(Island, person.id) is not None,
        alive=db.get(Life, person.id) is not None,
        changed=_changed(db, person),
        home=_image(db.scalar(homes.order_by(Homecoming.created.desc()).limit(1))),
        homes=db.scalar(select(func.count()).select_from(homes.subquery())) or 0,
        portrait=db.scalar(portraits.order_by(Snapshot.created.desc()).limit(1)),
        portraits=db.scalar(select(func.count()).select_from(portraits.subquery())) or 0,
    )
