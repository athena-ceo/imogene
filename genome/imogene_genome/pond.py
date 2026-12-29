# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""The warm pond: parts of images that go on living in others, whole, as mitochondria do in cells.

Two parts are of one kind when they differ only by their constants. A part draws something by itself, whatever the image
around it, so it can live in any. What is worth keeping is not left to chance: a pond stocked at random gave no better
children than new parts did (2026-12-29), so only parts of images that someone chose get in.
"""

from collections.abc import Collection, Iterable
from dataclasses import dataclass, field
from functools import lru_cache

from .breeding import textured
from .catalogue import GENES, NUMBER
from .language import ExpressionError, Node, check, colour, idle, image, number, outline, photos, read, type_of, walk, write

LEAST, MOST = 3, 9  # genes in a part that gets in by itself
POPULAR = 3  # images that have it, among those that were chosen
APART = 2  # and evolutions they come from
LIGHT = Node("relief", (Node("form"), number(0.5), number(2.0)))
SHADES = ((0.098, 0.098, 0.439), (0.373, 0.62, 0.627), (0.98, 0.941, 0.902))


@dataclass
class Find:
    """A kind of part met in the images someone chose."""

    part: Node  # as it is in the latest of them
    source: int  # which of them that is
    images: set[int] = field(default_factory=set)
    evolutions: set[object] = field(default_factory=set)

    @property
    def popular(self) -> bool:
        return len(self.images) >= POPULAR and len(self.evolutions) >= APART


def part(text: str) -> Node:
    """A part by itself, as it is written."""
    return read(f"(free (grey {text}))").args[0].args[0]


def size(n: Node) -> int:
    return sum(m.name in GENES for _, m in walk(n))


def look(n: Node, shades: Collection[tuple[float, float, float]] = SHADES) -> Node:
    """A part as an image of its own, in three colours."""
    return image(n, LIGHT, Node("palette", (Node("form"), *map(colour, shades))))


def shades(root: Node) -> tuple[tuple[float, float, float], ...]:
    """Three colours of an image, from dark to light, to show its parts in."""
    found = sorted({n.value for _, n in walk(root) if n.value is not None and len(n.value) == 3}, key=lambda c: 0.3 * c[0] + 0.55 * c[1] + 0.15 * c[2])
    if len(found) < 3 or sum(found[-1]) - sum(found[0]) < 0.9:
        return SHADES
    return found[0], found[len(found) // 2], found[-1]


def lives_alone(n: Node) -> bool:
    """Whether a part draws something wherever it is put: it needs nothing of the image it came from, and no photo."""
    if n.value is not None or photos(n) or any(m.name in GENES and GENES[m.name].part for _, m in walk(n)):
        return False
    try:
        if type_of(n) != NUMBER:
            return False
        check(look(n))
    except ExpressionError:
        return False
    return not idle(n) and textured(n)


@lru_cache(maxsize=20_000)
def parts(formula: str) -> dict[str, Node]:
    """The parts of an image that could live elsewhere, by their kind."""
    return {outline(n): n for _, n in walk(read(formula)) if n.name in GENES and LEAST <= size(n) <= MOST and lives_alone(n)}


@lru_cache(maxsize=20_000)
def kinds(formula: str) -> frozenset[str]:
    """Every kind of part in an image."""
    return frozenset(outline(n) for _, n in walk(read(formula)) if n.args)


def finds(chosen: Iterable[tuple[str, object]], known: Collection[str] = ()) -> list[Find]:
    """What could get in by itself from the images someone chose, each with its evolution, oldest first. The most popular
    come first, then the largest of the latest. `known` are the kinds that are not wanted, or are there already."""
    found: dict[str, Find] = {}
    for i, (formula, evolution) in enumerate(chosen):
        for kind, n in parts(formula).items():
            if kind in known:
                continue
            f = found.setdefault(kind, Find(n, i))
            f.part, f.source = n, i
            f.images.add(i)
            f.evolutions.add(evolution)
    # a part of a larger one that is met as often is only a piece of it
    pieces = {outline(n) for f in found.values() for p, n in walk(f.part) if p and outline(n) in found and found[outline(n)].images == f.images}
    whole = [f for kind, f in found.items() if kind not in pieces]
    # one that is not popular yet, around one that is or that is there already, would only bring that one again
    old = {*known, *(outline(f.part) for f in whole if f.popular)}
    whole = [f for f in whole if f.popular or not any(p and outline(n) in old for p, n in walk(f.part))]
    return sorted(whole, key=lambda f: (not f.popular, *((-len(f.evolutions), -len(f.images)) if f.popular else (-f.source, 0)), -size(f.part), write(f.part)))


def earlier(n: Node, formula: str) -> Node | None:
    """What a part was in an image that its own descends from: the same with other constants, or what it grew
    from. None if nothing there is like it."""
    there = parts(formula)
    kind = outline(n)
    if kind in there:
        return there[kind]
    inside = [there[k] for _, m in walk(n) if (k := outline(m)) in there]
    return max(inside, key=size, default=None)
