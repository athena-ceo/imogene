# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A name for an image about to be kept, from what Claude sees in it. The browser has one already, made from the formula:
this one takes its place if it comes in time, and nothing waits for it."""

from typing import Literal
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import claude
from .models import Asking, Person
from .settings import settings

LANGUAGES = {"en": "English", "fr": "French"}
Language = Literal["en", "fr"]
LONGEST = 30  # what the screen of a phone holds, or nearly


class Named(BaseModel):
    name: str


def _request(language: Language) -> str:
    return (
        "Someone bred this abstract, organic image and is about to keep it. Name it as its painter would: what it evokes, "
        "such as a place, a creature, a plant, a moment or a weather, and not what it is made of. Short: one to three words, at most 24 letters, in "
        f"{LANGUAGES[language]}, concrete and particular to this image. A capital for the first word only, and no full stop. "
        "Never « abstract », « organic », « texture » or « pattern »."
    )


def evoke(db: Session, person: Person, image: UUID, language: Language, picture: str) -> str:
    """The same image is named once in each language. Nothing when Claude finds no name."""
    said = f"{image} {language}"
    before = db.scalars(select(Asking).where(Asking.person_id == person.id, Asking.kind == "name", Asking.said == said))
    if found := next((a.formulas[0] for a in before if a.formulas), None):
        return found
    asking = claude.count(db, person, "name", said)
    seen = {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": picture}}
    answer = claude.ask(settings.eye_model, [seen, {"type": "text", "text": _request(language)}], Named, effort="low")
    claude.note(db, asking, answer)
    name = " ".join(answer.answer.name.split()).strip(" .\"«»“”") if answer.answer else ""
    if len(name) > LONGEST:
        name = ""
    asking.formulas = [name] if name else []
    db.commit()
    return name
