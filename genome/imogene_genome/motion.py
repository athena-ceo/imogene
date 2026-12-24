# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""How motion is inherited. It varies on its own, beside the image: a brood is the same whether it moves or not."""

from collections.abc import Collection, Sequence
from dataclasses import dataclass, replace
from random import Random

from .breeding import Birth, Change
from .catalogue import MOTION, RHYTHMS
from .language import Node, motion, moving, number, still, write


@dataclass(frozen=True)
class Motion:
    rhythm: str
    pace: float  # from 0, slow, to 1
    reach: float  # how far it goes from the image as it is written, from 0 to 1

    @property
    def node(self) -> Node:
        return Node(self.rhythm, (number(self.pace), number(self.reach)))


def motion_of(root: Node) -> Motion:
    """How an image moves: as it is written, or else in a way that is always the same for the same image."""
    if n := motion(root):
        return Motion(n.name, *(a.value[0] for a in n.args))
    rng = Random(write(root))
    return Motion(rng.choice(tuple(RHYTHMS)), round(rng.random(), 2), round(rng.uniform(0.3, 1), 2))


def _child(of: Motion, rng: Random, boldness: float) -> Motion:
    """A parent's motion, a little changed; now and then another rhythm."""
    nudge = lambda v: round(min(1.0, max(0.0, v + rng.uniform(-0.5, 0.5) * (0.16 + 0.5 * boldness))), 2)
    rhythm = rng.choice(tuple(RHYTHMS)) if rng.random() < 0.04 + 0.26 * boldness else of.rhythm
    return Motion(rhythm, nudge(of.pace), nudge(of.reach))


def animate(brood: Sequence[Birth], parents: Sequence[Node], rng: Random, boldness: float = 0.4, keep: Collection[str] = ()) -> list[Birth]:
    """A brood that moves: each image takes after one of its parents, exactly if motion is kept."""

    def one(b: Birth) -> Birth:
        if not b.parents:
            return replace(b, expression=moving(b.expression, motion_of(b.expression).node))
        k = 0 if MOTION in keep else rng.randrange(len(b.parents))
        before = motion_of(parents[b.parents[k]])
        after = before if MOTION in keep else _child(before, rng, boldness)
        change = Change(MOTION, write(before.node), write(after.node), k if len(b.parents) > 1 else None)
        return replace(b, expression=moving(b.expression, after.node), changes=(*b.changes, change) if after != before else b.changes)

    return [one(b) for b in brood]


def at_rest(brood: Sequence[Birth], parents: Sequence[Node]) -> list[Birth]:
    """A brood that is still. A motion written in the first parent is passed on as it is, for when it moves again."""
    return [replace(b, expression=moving(b.expression, motion(parents[b.parents[0]]) if b.parents else None)) for b in brood]
