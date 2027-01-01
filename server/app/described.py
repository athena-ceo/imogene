# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Creatures described in words: Claude writes the genes, the skin and the name of six.

What it writes is data, as for images (`words.py`): the parser reads the skins, and the browser brings the genes within
their ranges and teaches each body to walk. They are given one by one, as they are written, and remembered, so that the
same answer is never paid for twice.
"""

import json
import logging
from datetime import datetime, timedelta, timezone
from functools import cache
from pathlib import Path
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import AfterValidator, BaseModel, Field, StringConstraints, TypeAdapter, ValidationError
from sqlalchemy.orm import Session

from imogene_genome import ExpressionError, read, still, write
from imogene_genome.language import photos

from . import claude
from .account import Database, Member
from .creatures import Genes, Skin, Worn, creature_out, images, mine
from .db import Sessions
from .evolutions import planted
from .history import noted
from .models import Asking, Creature, Person
from .refusals import refuse
from .settings import settings

log = logging.getLogger("uvicorn.error")
router = APIRouter(prefix="/api/creatures/words", tags=["creatures"])
MANY = 6  # written for one description
PATIENCE = timedelta(minutes=4)  # one that is still being written after that never will be


@cache
def _language() -> str:
    """What Claude is told: the same for every request, so that it is read from its cache. The text is made from the
    tables of the genes, by web/tools/creatures/tell.mjs."""
    return Path(__file__).with_name("creatures.txt").read_text().replace("{many}", str(MANY))


class Shown(BaseModel):
    """A creature to change, as the browser writes it for Claude: what is as usual is left out, and its skin is a formula."""

    id: UUID
    genes: Genes
    skin: str = Field(max_length=20_000)


class Description(BaseModel):
    text: str = Field(min_length=1, max_length=300)
    creature: Shown | None = None  # to change; none to begin


class Asked(BaseModel):
    id: UUID


def _printed(longest: int) -> AfterValidator:
    return AfterValidator(lambda s: " ".join("".join(c if c.isprintable() else " " for c in s).split())[:longest].strip())


class Written(BaseModel):
    """A line of what Claude writes. Whatever else is in it belongs to the genes."""

    model_config = {"extra": "allow"}
    name: Annotated[str, _printed(30), StringConstraints(min_length=1)]
    line: Annotated[str, _printed(90)] = ""
    skin: str = ""
    trunk: dict


class Lesson(BaseModel):
    """What a creature is once it has learned to walk. The browser teaches it, and says so once."""

    genes: Genes | None = None  # none for one that never will


class DescribedOut(BaseModel):
    name: str
    line: str
    genes: dict
    skin: Skin | None  # none when it can't be read: the browser finds one
    lesson: Lesson | None = None  # none while it is still learning


class AnswerOut(BaseModel):
    said: str
    creature: UUID | None  # the one they were changed from
    creatures: list[DescribedOut]
    images: dict[UUID, Worn]  # that they wear
    writing: bool
    trouble: str | None


def _request(said: str, name: str, shown: Shown | None) -> str:
    if not shown:
        return f"<description>\n{said}\n</description>"
    creature = json.dumps({"name": name, **shown.genes, "skin": shown.skin}, ensure_ascii=False, separators=(",", ":"))
    return (
        f"The person has this creature and wants it changed. Write {MANY} that are plainly its relatives, with the change easy to "
        f"see. Change its skin only if the words ask for it: otherwise copy it exactly.\n<creature>\n{creature}\n</creature>\n<change>\n{said}\n</change>"
    )


def _unknown(constant: str) -> None:
    raise ValueError(f"{constant} is no number")


def _creature(line: str) -> Written | None:
    """What a line says, if it is a creature."""
    try:
        w = Written.model_validate(json.loads(line.strip().rstrip(","), parse_constant=_unknown))
        TypeAdapter(Genes).validate_python(_genes(w))
        return w
    except (ValueError, ValidationError, RecursionError) as e:
        if line.strip():
            log.info("Claude wrote a creature that cannot be read: %s", e)
        return None


def _genes(w: Written) -> dict:
    return {"trunk": w.trunk, **(w.model_extra or {})}


def _skin(db: Session, person: Person, formula: str, before: Creature | None, shown: str) -> Skin | None:
    """An image of its own, or what the creature it comes from wears, if that is the same or this one cannot be read."""
    kept = creature_out(before).skin if before else None
    try:
        node = still(read(formula))
        if photos(node) or (before and write(node) == write(still(read(shown)))):
            return kept
    except ExpressionError as e:
        log.info("Claude wrote a skin that cannot be read: %s", e)
        return kept
    return Skin(image=planted(db, person, node, (None, None)).id)


def _write(id: UUID, request: str, shown: str) -> None:
    """Has Claude write them, after the browser had its answer: it asks again for those that have come."""
    with Sessions() as db:
        asking = db.get_one(Asking, id)
        person = db.get_one(Person, asking.person_id)

        def meet(line: str) -> None:
            w = _creature(line) if len(asking.formulas) < MANY else None
            if not w:
                return
            before = db.get(Creature, asking.creature_id) if asking.creature_id else None
            skin = _skin(db, person, w.skin, before, shown)
            asking.formulas = [*asking.formulas, DescribedOut(name=w.name, line=w.line, genes=_genes(w), skin=skin).model_dump(mode="json")]
            db.commit()

        trouble = "words_unavailable"
        try:
            claude.note(db, asking, claude.listen(settings.words_model, request, meet, _language(), fallback=True))
            trouble = "described_empty"
        except HTTPException as e:
            trouble = e.detail["code"]
        finally:
            asking.trouble = None if asking.formulas else trouble
            asking.ended = datetime.now(timezone.utc)
            db.commit()


@router.post("", status_code=201)
def describe(d: Description, after: BackgroundTasks, db: Database, person: Member) -> Asked:
    """Has creatures written for some words, or for a change to one."""
    said = d.text.strip()
    if not said:
        raise refuse(422, "described_missing")
    before = mine(db, person, d.creature.id) if d.creature else None
    request = _request(said, before.name if before else "", d.creature)
    asking = claude.count(db, person, "creatures", said)
    asking.creature_id = before and before.id
    noted(db, person, "described")
    db.commit()
    after.add_task(_write, asking.id, request, d.creature.skin if d.creature else "")
    return Asked(id=asking.id)


def _asked(db: Session, person: Person, id: UUID, change: bool = False) -> Asking:
    a = db.get(Asking, id, with_for_update=change)
    if a is None or a.person_id != person.id or a.kind != "creatures":
        raise refuse(404, "words_missing")
    return a


@router.put("/{id}/{number}/lesson", status_code=204)
def learned(id: UUID, number: int, lesson: Lesson, db: Database, person: Member) -> None:
    """Remembers what one of them learned, so that it need not learn again. The first to say so is right."""
    a = _asked(db, person, id, change=True)
    if not 0 <= number < len(a.formulas):
        raise refuse(404, "words_missing")
    a.lessons = {str(number): lesson.model_dump(mode="json"), **a.lessons}
    db.commit()


@router.get("/{id}", response_model_exclude_none=True)
def described(id: UUID, db: Database, person: Member) -> AnswerOut:
    """Those that have come so far."""
    a = _asked(db, person, id)
    lost = a.ended is None and a.created < datetime.now(timezone.utc) - PATIENCE
    creatures = [DescribedOut.model_validate({**c, "lesson": a.lessons.get(str(i))}) for i, c in enumerate(a.formulas)]
    return AnswerOut(
        said=a.said, creature=a.creature_id, creatures=creatures, writing=a.ended is None and not lost,
        images=images(db, person, {c.skin.image for c in creatures if c.skin and c.skin.image}),
        trouble="words_unavailable" if lost and not creatures else a.trouble,
    )
