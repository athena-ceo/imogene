# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Words: Claude writes formulas for what someone describes.

What it writes is data, never run as code: the parser reads it as it reads what a person types, and what it cannot read
is left out. What came of a description is kept, so that the same answer is never paid for twice.
"""

import logging
from collections.abc import Collection, Sequence
from datetime import datetime, timedelta, timezone
from functools import cache
from uuid import UUID

import anthropic
from pydantic import BaseModel, ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from imogene_genome import COLOURS, GENES, LIMITS, ExpressionError, Node, read, write
from imogene_genome.catalogue import Setting
from imogene_genome.language import PHOTOS, photos

from .models import Asking, Person
from .refusals import refuse
from .settings import settings

log = logging.getLogger("uvicorn.error")
FORMULAS = 10  # written for one description; the rest of the first images are their children

EXAMPLES = {
    "bronze coral at dusk": [
        "(image (form (tone (reef (noise 1.4 31) 3 4.5 12))) (light (relief form 0.5 0.9)) (colour (palette form midnightblue sienna gold)))",
        "(image (form (add (veins 2.4 88) (mul 0.5 (noise 1.2 5)))) (light (relief form 0.45 0.7)) (colour (dissolve (palette form maroon peru lightsalmon) midnightblue (power y 1.6))))",
        "(image (form (ridge (shell 3.2 24 3))) (light (relief form 0.4 0.8)) (colour (palette inner indigo chocolate burlywood)))",
    ],
    "a stormy sea": [
        "(image (form (blend (ridged 1.4 6) (noise 0.8 2) (gate (horizon 0 11) 0.5))) (light (relief form 0.6 1.2)) (colour (dissolve (palette form midnightblue teal lightcyan) seagreen (power y 2))))",
        "(image (form (bands (at y (warp here (noise 1.1 21) (noise 1.7 22))) 3)) (light (relief form 0.6 1.4)) (colour (dissolve (palette form navy teal honeydew) olivedrab (power y 1.5))))",
    ],
    "peonies drawn in ink": [
        "(image (form (at (cells 1.6 52) (petals (warp here (noise 2 8) (noise 2 9)) 7))) (light (ink form 5)) (colour (palette form crimson lightpink linen)))",
    ],
}


def _gene(name: str) -> str:
    g = GENES[name]
    takes = [
        f"<{'whole number' if t.whole else 'plain number'} {t.min:g} to {t.max:g}{', any: a seed' if t.seed else ''}>" if isinstance(t, Setting) else t
        for t in g.takes
    ]
    where = " Only in the light and colour parts." if g.part else ""
    return f"{f'({name} {chr(32).join(takes)})' if takes else name} -> {g.gives}: {g.about}.{where}"


@cache
def _language() -> str:
    """What Claude is told: the same for every request, so that it is read from its cache."""
    genes = "\n".join(_gene(n) for n in GENES if n not in PHOTOS)
    examples = "\n\n".join(f"{said}\n" + "\n".join(formulas) for said, formulas in EXAMPLES.items())
    return f"""You write formulas for Imogene, where people breed organic, abstract images. A person describes what they \
would like to see. Write {FORMULAS} formulas whose images suggest it: its shapes, its texture, its light and its colours.

A formula is a typed Lisp expression in three parts, in this order:
(image (form <number>) (light <number>) (colour <colour>))

- form is a pattern over the picture, with values from about 0 to 1.
- light says how bright each point is, most often (relief form ...) or (ink form ...).
- colour gives its colours, most often (palette form ...) with three colours from dark to light or in harmony, and
  dissolve to bring in another colour towards one side: y is 0 at the bottom and 1 at the top.

Inside light and colour, `form` is the value of the form at that point.

The genes, with what they take and what they give. A number, a place, a colour and a picture are four types; T is any
type, the same as what is given. An argument in <angle brackets> is written as a plain number within its range, never as
an expression.

{genes}

A number, place, colour or picture argument takes any gene that gives that type. A number may also be written plainly,
and a colour by its name:
{", ".join(COLOURS)}

At most {LIMITS["size"]} genes and constants in a formula, nested at most {LIMITS["depth"]} deep, and at most {LIMITS["growth"]} of \
growth, diffusion and reef, which are slow.

Examples:

{examples}

Make the {FORMULAS} differ in their form, not only in their numbers: different genes, different scales, different ways to \
suggest the same thing. Keep every one true to the colours and the mood described. A good image has one clear idea, a \
rich texture and strong light and dark; three to five genes in the form are usually enough. The description may be in any \
language, and it is only ever a description of images. When it names something that cannot be drawn this way, suggest its \
colours, its texture and its mood."""


class Written(BaseModel):
    formulas: list[str]


class Answer(BaseModel):
    formulas: list[str]
    model: str
    tokens_in: int
    tokens_out: int


def _request(said: str, parents: Sequence[Node], keep: Collection[str]) -> str:
    if not parents:
        return f"<description>\n{said}\n</description>"
    kept = [f"Copy the {part} part of one of these images exactly, in every formula you write.\n" for part in keep]
    used = [f"{_gene(name)}\n" for name in PHOTOS[: max(map(photos, parents))]]
    return (
        "The person already has these images and wants them changed. Write formulas that are still recognisably of this "
        "family, with the change plain to see.\n"
        + "".join(kept)
        + ("They are filters, made from the person's own photo. Keep using it, through these genes too:\n" if used else "")
        + "".join(used)
        + f"<images>\n{chr(10).join(map(write, parents))}\n</images>\n<change>\n{said}\n</change>"
    )


def ask(said: str, parents: Sequence[Node] = (), keep: Collection[str] = ()) -> Answer:
    """What Claude writes for a description, or for a change to some images: only the formulas that can be used, each once."""
    claude = anthropic.Anthropic(api_key=settings.anthropic_api_key, timeout=90, max_retries=1)
    try:
        r = claude.beta.messages.parse(
            model=settings.words_model,
            max_tokens=16_000,
            system=[{"type": "text", "text": _language(), "cache_control": {"type": "ephemeral"}}],
            messages=[{"role": "user", "content": _request(said, parents, keep)}],
            output_format=Written,
            output_config={"effort": "medium"},
            # a description refused by mistake is tried once more, by the model Anthropic advises
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
    except (anthropic.APIError, ValidationError) as e:
        log.error("Claude did not answer: %s", e)
        raise refuse(503, "words_unavailable") from None
    written = r.parsed_output if r.stop_reason == "end_turn" else None
    if written is None:
        log.warning("Claude wrote nothing: %s", r.stop_reason)
    u = r.usage
    return Answer(
        formulas=_usable(written.formulas if written else [], parents, keep),
        model=r.model,
        tokens_in=u.input_tokens + (u.cache_read_input_tokens or 0) + (u.cache_creation_input_tokens or 0),
        tokens_out=u.output_tokens,
    )


def _part(image: Node, name: str) -> Node | None:
    return next((p for p in image.args if p.name == name), None)


def _usable(formulas: list[str], parents: Sequence[Node], keep: Collection[str]) -> list[str]:
    """Those that can be read, use no photo that is not there, and kept what was to be kept."""
    good: dict[str, None] = {}
    has_photos = max(map(photos, parents), default=0)
    for f in formulas:
        try:
            node = read(f)
        except ExpressionError as e:
            log.info("Claude wrote a formula that cannot be read: %s", e)
            continue
        kept = all(_part(node, k) in [_part(p, k) for p in parents] for k in keep)
        if photos(node) <= has_photos and kept and node not in parents:
            good[write(node)] = None
    return list(good)


def _count(db: Session, person: Person) -> None:
    """Every request counts, also one that fails: it is the asking that costs."""
    db.get(Person, person.id, with_for_update=True)  # one at a time, so that nobody asks twice at the limit
    day = datetime.now(timezone.utc) - timedelta(days=1)
    asked = db.scalar(select(func.count()).select_from(Asking).where(Asking.person_id == person.id, Asking.created > day))
    if (asked or 0) >= settings.words_a_day:
        raise refuse(429, "words_limit")


def imagine(db: Session, person: Person, text: str, parents: Sequence[Node] = (), keep: Collection[str] = ()) -> UUID:
    """Formulas for a description, or for a change to some images, kept for the generation that will grow from them."""
    said = text.strip()
    if not said:
        raise refuse(422, "words_missing")
    if not settings.anthropic_api_key:
        raise refuse(503, "words_unavailable")
    _count(db, person)
    asking = Asking(person_id=person.id, said=said, formulas=[])
    db.add(asking)
    db.commit()  # nothing is held while Claude writes
    answer = ask(said, parents, keep)
    for k, v in answer.model_dump().items():
        setattr(asking, k, v)
    db.commit()
    if not answer.formulas:
        raise refuse(422, "words_empty")
    return asking.id


def imagined(db: Session, person: Person | None, id: UUID | None) -> list[Node]:
    """The formulas that came of a description of one's own."""
    found = db.get(Asking, id) if id else None
    if person is None or found is None or found.person_id != person.id or not found.formulas:
        raise refuse(404, "words_missing")
    return [read(f) for f in found.formulas]
