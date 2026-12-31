# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""The formulas that living things carry, and what each does in an image.

A body shape says how large something is, from where it sits along a body. A behaviour says how much an animal feels like
doing something, from what it senses. Bodies and minds are lived elsewhere: here their formulas are read and checked, and
turned into parts of images. What a shape reads along a body, an image reads in its own form, from its low places to its high
ones. What a mind senses becomes patterns of the image, among which the behaviour chooses.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from functools import cached_property, lru_cache
from random import Random
from typing import Self

from .language import ExpressionError, Node, lisp, number, outline, walk, write

SHAPE, URGES = "along", ("eat", "hunt", "flee", "herd", "rest")
SENSES = ("hunger", "danger", "prey", "food", "company", "tired", "age", "hidden", "sheltered", "ripe", "hurt")
LONGEST, TOP = 15, 4.0  # words and numbers in one, and the largest of the numbers
AMOUNT, TRUTH = "amount", "truth"
WORDS = {
    "add": ((AMOUNT, AMOUNT), AMOUNT), "less": ((AMOUNT, AMOUNT), AMOUNT), "mul": ((AMOUNT, AMOUNT), AMOUNT), "max": ((AMOUNT, AMOUNT), AMOUNT), "min": ((AMOUNT, AMOUNT), AMOUNT),
    "if": ((TRUTH, AMOUNT, AMOUNT), AMOUNT), ">": ((AMOUNT, AMOUNT), TRUTH), "and": ((TRUTH, TRUTH), TRUTH), "or": ((TRUTH, TRUTH), TRUTH), "not": ((TRUTH,), TRUTH),
}
WAVE, RISING = "wave", "rising"  # the first is only for bodies, the second only for minds
ANYTHING = Node("*")
_WAVES = (2, 10)  # that the image gene of waves can draw


@dataclass(frozen=True)
class Rule:
    """A body shape or, if it has an urge, a behaviour."""

    node: Node
    urge: str = ""

    @classmethod
    def of(cls, text: str, urge: str = "") -> Self:
        """Read one, or raise if it could not be the formula of a body or of a mind."""
        rule = cls(lisp(text), urge)
        if urge and urge not in URGES:
            raise ExpressionError("no_function", name=urge)
        rule._check(rule.node, AMOUNT)
        if rule._long(rule.node) > LONGEST or not rule.heard:
            raise ExpressionError("too_long" if rule.heard else "empty")
        return rule

    def _check(self, n: Node, wanted: str) -> None:
        if n.value is not None:
            if wanted != AMOUNT or len(n.value) != 1 or not 0 <= n.value[0] <= TOP:
                raise ExpressionError("wrong_type", text=write(n), given=AMOUNT, wanted=wanted)
            return
        if not n.args:
            if wanted != AMOUNT or n.name not in ((*SENSES, *URGES) if self.urge else (SHAPE,)):
                raise ExpressionError("no_function", name=n.name)
            return
        if n.name == RISING and self.urge and len(n.args) == 1 and n.args[0].name in SENSES and not n.args[0].args:
            given, takes = AMOUNT, ()
        elif n.name == WAVE and not self.urge:
            takes, given = (AMOUNT,), AMOUNT
        elif n.name in WORDS:
            takes, given = WORDS[n.name]
        else:
            raise ExpressionError("no_function", name=n.name)
        if given != wanted:
            raise ExpressionError("wrong_type", text=write(n), given=given, wanted=wanted)
        if takes and len(takes) != len(n.args):
            raise ExpressionError("arguments", name=n.name, takes=len(takes), given=len(n.args))
        for a, t in zip(n.args, takes):
            self._check(a, t)

    def _long(self, n: Node) -> int:
        return 1 if n.name == RISING else 1 + sum(map(self._long, n.args))

    @cached_property
    def heard(self) -> tuple[Node, ...]:
        """What it listens to, each once, in the order it is written."""

        def all_in(n: Node) -> list[Node]:
            if n.name == RISING or (n.value is None and not n.args):
                return [n]
            return [m for a in n.args for m in all_in(a)]

        return tuple(dict.fromkeys(all_in(self.node)))

    @cached_property
    def _most(self) -> float:
        """The most it comes to, near enough, when what it listens to goes from 0 to 1."""
        rng = Random(1)
        ends = [{h: v for h in self.heard} for v in (0.0, 0.25, 0.5, 0.75, 1.0)]
        return max(_worth(self.node, at) for at in (*ends, *({h: rng.random() for h in self.heard} for _ in range(200))))

    def image(self, patterns: Sequence[Node]) -> Node:
        """The part of an image that it comes to, when what it listens to is these patterns. It stays within what an image can show."""
        n = _drawn(self.node, dict(zip(self.heard, patterns, strict=True)).__getitem__)
        return n if self._most <= 1.001 else Node("mul", (number(round(1 / self._most, 3)), n))

    def into(self, old: Node, others: Sequence[Node], rng: Random) -> Node:
        """What becomes of a part of an image. What it listens to is this part, then other patterns of the image, then the same
        part seen elsewhere, each in the place that chance gives it."""
        more = [o for o in others if o != old]
        rng.shuffle(more)
        patterns = [old, *more][: len(self.heard)]
        while len(patterns) < len(self.heard):
            patterns.append(Node("at", (old, Node("turn", (Node("zoom", (Node("here"), number(round(rng.uniform(1.4, 2.3), 2)))), number(round(rng.uniform(0.4, 5.8), 2)))))))
        if len(patterns) > 1:
            rng.shuffle(patterns)
        return self.image(patterns)

    @cached_property
    def words(self) -> frozenset[str]:
        """The genes of images that it is made of there."""
        return frozenset(n.name for _, n in walk(self.image([ANYTHING] * len(self.heard))) if n.name not in ("", "*"))

    def lives_in(self, root: Node) -> bool:
        """Whether an image has a part like it, whatever its constants and its patterns."""
        like = self.image([ANYTHING] * len(self.heard))
        return any(_alike(n, like) for _, n in walk(root))


def _worth(n: Node, felt: dict[Node, float]) -> float:
    if n in felt:
        return felt[n]
    if n.value is not None:
        return n.value[0]
    a, b, c = (*(_worth(x, felt) for x in n.args), 0.0, 0.0)[:3]
    match n.name:
        case "add":
            return a + b
        case "less":
            return max(0.0, a - b)
        case "mul":
            return a * b
        case "max" | "or":
            return max(a, b)
        case "min" | "and":
            return min(a, b)
        case ">":
            return min(1.0, max(0.0, 0.5 + 4 * (a - b)))
        case "not":
            return 1 - a
        case "if":
            return a * b + (1 - a) * c
    return 1.0  # the top of a wave


def _drawn(n: Node, hear: Callable[[Node], Node]) -> Node:
    if n.value is not None:
        return n
    if n.name == RISING or not n.args:
        return hear(n)
    if n.name == WAVE:
        x = n.args[0]
        if x.name == "mul" and x.args[1].value and x.args[1].value[0] in range(_WAVES[0], _WAVES[1] + 1):
            return Node("bands", (_drawn(x.args[0], hear), x.args[1]))
        return Node("bands", (Node("mul", (_drawn(x, hear), number(1 / _WAVES[0]))), number(_WAVES[0])))
    args = tuple(_drawn(a, hear) for a in n.args)
    if n.name == "less":  # the difference of an image has no sign
        return Node("sub", (Node("max", args), args[1]))
    return Node(n.name, args)


def _alike(n: Node, like: Node) -> bool:
    if like == ANYTHING:
        return True
    if like.value is not None:
        return n.value is not None and len(n.value) == len(like.value)
    return n.value is None and n.name == like.name and len(n.args) == len(like.args) and all(map(_alike, n.args, like.args))


@lru_cache(maxsize=2_000)
def rule(text: str, urge: str = "") -> Rule:
    return Rule.of(text, urge)


@lru_cache(maxsize=20_000)
def kind(text: str) -> str:
    """A formula without its constants."""
    return outline(lisp(text))
