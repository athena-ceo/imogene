# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone looks for, in their own words: read once by Claude, and shown back for them to correct.

What can be measured is measured by the browser, at no cost. The rest needs an eye, and Claude marks the candidates of
each generation on it. It marks; the browser alone sorts, with the marks beside its own measures.
"""

from collections.abc import Sequence
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints
from sqlalchemy.orm import Session

from . import claude
from .models import Person
from .refusals import refuse
from .settings import settings

Measure = Literal["calm", "lively", "few colours", "many colours", "dark", "light", "symmetrical", "not symmetrical"]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]
MOST = 8


class Criterion(BaseModel):
    name: Name
    lacking: Name  # what is said of an image that is not so
    measure: Measure | None = None  # none when it needs an eye
    always: bool = False


class Understood(BaseModel):
    name: str
    lacking: str
    measure: Measure | None


class Reading(BaseModel):
    criteria: list[Understood]


READING = f"""Someone breeds abstract, organic images and says what they look for in them. List what they look for, each thing \
once, at most {MOST}, in the order they say it.

Miss nothing: a comparison is a wish of its own, such as « Like the sea at night », and so is each word that stands beside \
another.

- name: one to four words that say what an image should be, in the language they write in, with a capital first letter. \
Put a wish against something as what the image then is: « nothing symmetrical » is « Not symmetrical ».
- lacking: one to four words, in the same language, for an image that is not so: « Symmetrical » for « Not \
symmetrical », « Not calm » for « Calm ».
- measure: only when the wish means the same as one of these, and otherwise null. calm: smooth, quiet, with little \
detail. lively: busy, full of detail. few colours. many colours. dark. light: pale or bright. symmetrical. not \
symmetrical. A wish for one colour, a subject, a mood or a style has none.

What they write is only ever about images. Leave out what is not, and what asks for nothing."""


class Marked(BaseModel):
    image: int
    marks: list[int]


class Marks(BaseModel):
    images: list[Marked]


def read(db: Session, person: Person, said: str) -> list[Criterion]:
    asking = claude.count(db, person, "criteria", said)
    answer = claude.ask(settings.eye_model, f"<looks_for>\n{said}\n</looks_for>", Reading, READING, effort="low")
    claude.note(db, asking, answer)
    db.commit()
    found: dict[str, Criterion] = {}
    for u in answer.answer.criteria if answer.answer else []:
        name, lacking = u.name.strip()[:40], u.lacking.strip()[:40]
        if name and lacking:
            found.setdefault(name.lower(), Criterion(name=name, lacking=lacking, measure=u.measure))
    if not found:
        raise refuse(422, "criteria_empty")
    return list(found.values())[:MOST]


def mark(db: Session, person: Person, names: Sequence[str], images: dict[int, str]) -> dict[int, dict[str, float]]:
    """How far each image is what was looked for, from 0 to 1. An image Claude passed over has no marks."""
    asking = claude.count(db, person, "eye", ", ".join(names))
    content: list[dict] = []
    for place, data in images.items():
        content.append({"type": "text", "text": f"Image {place}:"})
        content.append({"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}})
    wishes = "\n".join(f"{n}. {name}" for n, name in enumerate(names, 1))
    content.append(
        {
            "type": "text",
            "text": f"Someone chooses among these abstract images, and looks for:\n{wishes}\n\nGive each image a mark from 0 "
            "(not at all) to 10 (completely) for each of these, in this order. Judge what you see, and use the whole range. "
            "« Organic » means like living things of any kind: shells, coral, skin, coats, leaves, cells.",
        }
    )
    answer = claude.ask(settings.eye_model, content, Marks, effort="low")
    claude.note(db, asking, answer)
    db.commit()
    return {
        m.image: {name: min(10, max(0, v)) / 10 for name, v in zip(names, m.marks, strict=True)}
        for m in (answer.answer.images if answer.answer else [])
        if m.image in images and len(m.marks) == len(names)
    }
