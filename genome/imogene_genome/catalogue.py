# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""The gene catalogue: what each gene takes and gives, read from genes.json."""

import json
import math
from dataclasses import dataclass
from importlib.resources import files

NUMBER, PLACE, COLOUR, PICTURE = "number", "place", "colour", "picture"
TRUTH = "truth"  # how true something is, from 0 to 1
MOTION = "motion"  # the part of an image that says how it moves, and what a rhythm gives
TYPES = (NUMBER, PLACE, COLOUR, PICTURE, TRUTH)
ANY = "T"  # a gene that gives any type gives that of the first argument of any type


def tidy(value: float) -> float:
    """The one precision at which numbers are kept, so that what is printed reads back unchanged."""
    return float(f"{value:.6g}")


@dataclass(frozen=True)
class Setting:
    """An argument that is always a plain number within a range, never an expression."""

    min: float
    max: float
    whole: bool = False
    seed: bool = False
    name: str = ""  # what it is, for the screens to say; a seed is only ever drawn again


@dataclass(frozen=True)
class Gene:
    name: str
    gives: str
    takes: tuple[str | Setting, ...]
    cost: float
    weight: float
    part: bool = False  # only meaningful in the light and colour parts of an image
    harmony: bool = False  # its colours are chosen together
    grows: bool = False  # a pattern that develops over many small steps
    effect: bool = False  # what a photographer does to a photo
    softens: bool = False  # draws its picture once more, softened
    repeats: int | None = None  # which argument is a move made again and again; how many times comes right after it
    within: str = ""  # means something only inside this gene, or any that repeats
    about: str = ""


_data = json.loads(files(__package__).joinpath("genes.json").read_text())
VERSION: int = _data["version"]
LIMITS: dict[str, int] = _data["limits"]
# what only leads from one kind of value to another has no image of its own to show in the library
UNSHOWN: frozenset[str] = frozenset(_data["unshown"])
# ready-made selections of genes, by name; None for all of them
CHARACTERS: dict[str, frozenset[str] | None] = {k: frozenset(v) if v else None for k, v in _data["characters"].items()}
GENES: dict[str, Gene] = {
    name: Gene(
        name,
        g["gives"],
        tuple(Setting(**t) if isinstance(t, dict) else t for t in g["takes"]),
        g["cost"],
        g["weight"],
        g.get("part", False),
        g.get("harmony", False),
        g.get("pass") == "growth",
        g.get("effect", False),
        "softens" in g,
        g.get("repeats"),
        g.get("within", ""),
        g["about"],
    )
    for name, g in _data["genes"].items()
}
# the ways an image can move. They are no genes: they change nothing in an image that is still
RHYTHMS: dict[str, Gene] = {
    name: Gene(name, MOTION, tuple(Setting(**t) for t in _data["motion"]["takes"]), 0, 0, about=about)
    for name, about in _data["motion"]["rhythms"].items()
}
COLOURS: dict[str, tuple[float, float, float]] = {
    name: tuple(tidy(int(h[i : i + 2], 16) / 255) for i in (0, 2, 4)) for name, h in _data["colours"].items()
}
COLOUR_NAMES = {rgb: name for name, rgb in COLOURS.items()}


def _oklab(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    r, g, b = (v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in rgb)
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )


@dataclass(frozen=True)
class Shade:
    """A named colour as the eye sees it: lightness, strength and hue."""

    rgb: tuple[float, float, float]
    lab: tuple[float, float, float]

    @property
    def light(self) -> float:
        return self.lab[0]

    @property
    def strength(self) -> float:
        return math.hypot(self.lab[1], self.lab[2])

    @property
    def hue(self) -> float:
        return math.atan2(self.lab[2], self.lab[1])


SHADES = tuple(Shade(rgb, _oklab(rgb)) for rgb in COLOURS.values())


def neighbours(rgb: tuple[float, float, float], count: int = 6) -> list[Shade]:
    """The named colours nearest to a colour, to the eye."""
    lab = _oklab(tuple(min(1.0, max(0.0, v)) for v in rgb))
    return sorted((s for s in SHADES if s.rgb != rgb), key=lambda s: math.dist(s.lab, lab))[:count]
