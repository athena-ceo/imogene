# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Words: Claude writes formulas for what someone describes.

What it writes is data, never run as code: the parser reads it as it reads what a person types, and what it cannot read
is left out. What came of a description is kept, so that the same answer is never paid for twice.
"""

import logging
from collections.abc import Collection, Sequence
from functools import cache
from uuid import UUID

from pydantic import BaseModel
from sqlalchemy.orm import Session

from imogene_genome import COLOURS, GENES, LIMITS, MOTION, ExpressionError, Node, read, still, write
from imogene_genome.breeding import GROWING
from imogene_genome.catalogue import Setting
from imogene_genome.language import PHOTOS, photos

from . import claude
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
    "a zebra in the evening": [
        "(image (form (tone (stripes (noise 0.9 4) 0 5 3))) (light (relief form 0.3 0.9)) (colour (dissolve (palette form midnightblue dimgray linen) coral (power y 2.5))))",
    ],
    "a dahlia": [
        "(image (form (seeds 9 137.508 0.9)) (light (relief form 0.4 1)) (colour (dissolve (palette form maroon crimson lightpink) gold (gate 0.25 radius))))",
    ],
    "folded silk": [
        "(image (form (at (noise 1.3 7) (repeat (warp here (noise 1.2 3) (noise 1.2 5)) 3))) (light (relief form 0.55 0.9)) (colour (palette inner maroon coral antiquewhite)))",
    ],
    "peonies drawn in ink": [
        "(image (form (at (cells 1.6 52) (petals (warp here (noise 2 8) (noise 2 9)) 7))) (light (ink form 5)) (colour (palette form crimson lightpink linen)))",
    ],
}


_ONLY = {"repeat": " Only in the place that repeat, echoes or escape takes.", "with": " Only in the first argument of with."}


def _gene(name: str) -> str:
    g = GENES[name]
    takes = [
        f"<{'whole number' if t.whole else 'plain number'} {t.min:g} to {t.max:g}{', any: a seed' if t.seed else ''}>" if isinstance(t, Setting) else t
        for t in g.takes
    ]
    where = " Only in the light and colour parts." if g.part else _ONLY.get(g.within, "")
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

The genes, with what they take and what they give. A number, a place, a colour, a picture and a truth are five types; T is
any type, the same as what is given. An argument in <angle brackets> is written as a plain number within its range, never as
an expression.

{genes}

A number, place, colour or picture argument takes any gene that gives that type. A number may also be written plainly,
and a colour by its name:
{", ".join(COLOURS)}

repeat and echoes fold a texture into fine, grown detail: 2 to 4 steps of a small move are enough, and more turn to grain. \
What they hold is worked out once for each step, so keep it short. if draws two textures that grow into each other; passes \
gives it a softer border than >.

At most {LIMITS["size"]} genes and constants in a formula, nested at most {LIMITS["depth"]} deep, and at most {LIMITS["growth"]} of \
{", ".join(GROWING)}, which are slow.

Examples:

{examples}

Make the {FORMULAS} differ in their form, not only in their numbers: different genes, different scales, different ways to \
suggest the same thing. Keep every one true to the colours and the mood described. A good image has one clear idea, a \
rich texture and strong light and dark; three to five genes in the form are usually enough. The description may be in any \
language, and it is only ever a description of images. When it names something that cannot be drawn this way, suggest its \
colours, its texture and its mood."""


class Written(BaseModel):
    formulas: list[str]


def _request(said: str, parents: Sequence[Node], keep: Collection[str]) -> str:
    if not parents:
        return f"<description>\n{said}\n</description>"
    kept = [f"Copy the {part} part of one of these images exactly, in every formula you write.\n" for part in keep]
    used = [f"{_gene(name)}\n" for name in PHOTOS[: max(map(photos, parents))]]
    return (
        "The person already has these images and wants them changed. Write formulas that are still recognisably of this "
        "family, with the change plain to see.\n"
        + "".join(kept)
        + ("They are filters, made from the person's own photo. Keep it easy to recognise, and prefer what a photographer would do to it over patterns laid on it, unless the words ask for them. Keep using it, through these genes too:\n" if used else "")
        + "".join(used)
        + f"<images>\n{chr(10).join(map(write, parents))}\n</images>\n<change>\n{said}\n</change>"
    )


def _part(image: Node, name: str) -> Node | None:
    return next((p for p in image.args if p.name == name), None)


def _usable(formulas: list[str], parents: Sequence[Node], keep: Collection[str]) -> list[str]:
    """Those that can be read, use no photo that is not there, and kept what was to be kept."""
    good: dict[str, None] = {}
    has_photos = max(map(photos, parents), default=0)
    for f in formulas:
        try:
            node = still(read(f))
        except ExpressionError as e:
            log.info("Claude wrote a formula that cannot be read: %s", e)
            continue
        kept = all(_part(node, k) in [_part(p, k) for p in parents] for k in keep)
        if photos(node) <= has_photos and kept and node not in parents:
            good[write(node)] = None
    return list(good)


def imagine(db: Session, person: Person, text: str, parents: Sequence[Node] = (), keep: Collection[str] = ()) -> UUID:
    """Formulas for a description, or for a change to some images, kept for the generation that will grow from them."""
    said = text.strip()
    if not said:
        raise refuse(422, "words_missing")
    parents, keep = [still(p) for p in parents], [k for k in keep if k != MOTION]  # motion is inherited, not written
    asking = claude.count(db, person, "formulas", said)
    answer = claude.ask(settings.words_model, _request(said, parents, keep), Written, _language(), fallback=True)
    claude.note(db, asking, answer)
    asking.formulas = _usable(answer.answer.formulas if answer.answer else [], parents, keep)
    db.commit()
    if not asking.formulas:
        raise refuse(422, "words_empty")
    return asking.id


def imagined(db: Session, person: Person | None, id: UUID | None) -> list[Node]:
    """The formulas that came of a description of one's own."""
    found = db.get(Asking, id) if id else None
    if person is None or found is None or found.person_id != person.id or found.kind != "formulas" or not found.formulas:
        raise refuse(404, "words_missing")
    return [read(f) for f in found.formulas]
