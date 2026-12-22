# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""Expressions: reading, writing, checking and measuring them. They are data and are never run as code."""

import re
from collections.abc import Iterator
from dataclasses import dataclass

from .catalogue import ANY, COLOUR, COLOUR_NAMES, COLOURS, GENES, LIMITS, NUMBER, PICTURE, Setting, tidy

Path = tuple[int, ...]
PARTS = {"form": NUMBER, "light": NUMBER, "colour": COLOUR}


class ExpressionError(ValueError):
    """The text or the tree is not a valid expression. The message is for the person who wrote it."""


@dataclass(frozen=True)
class Node:
    """A gene with its arguments, or a constant: a number (one value) or a colour (three)."""

    name: str
    args: tuple["Node", ...] = ()
    value: tuple[float, ...] | None = None

    def __str__(self) -> str:
        return write(self)


def number(v: float) -> Node:
    return Node("", (), (tidy(v),))


def colour(rgb: tuple[float, float, float]) -> Node:
    return Node("", (), tuple(tidy(v) for v in rgb))


def image(form: Node, light: Node, col: Node) -> Node:
    return Node("image", (Node("form", (form,)), Node("light", (light,)), Node("colour", (col,))))


# ---- reading and writing

_TOKEN = re.compile(r"\s*(?:;[^\n]*\n\s*)*(#\(|\(|\)|[^\s();#]+|$)")
_MAX_TEXT = 20_000


def read(text: str) -> Node:
    """Parse and check an expression."""
    if len(text) > _MAX_TEXT:
        raise ExpressionError("This expression is too long.")
    tokens, at = [], 0
    while at < len(text):
        m = _TOKEN.match(text, at)
        if not m:
            raise ExpressionError(f"I cannot read « {text[at : at + 12].strip()} ».")
        if m.group(1):
            tokens.append(m.group(1))
        at = m.end() if m.end() > at else at + 1
    if not tokens:
        raise ExpressionError("The expression is empty.")
    node, rest = _read(tokens, 0, 0)
    if rest != len(tokens):
        raise ExpressionError(f"There is something after the end: « {tokens[rest]} ».")
    check(node)
    return node


def _number(token: str) -> float | None:
    return float(token) if re.fullmatch(r"[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d{1,2})?", token) else None


def _read(tokens: list[str], i: int, depth: int) -> tuple[Node, int]:
    if depth > LIMITS["depth"] + 4:
        raise ExpressionError("This expression is nested too deeply.")
    if i >= len(tokens):
        raise ExpressionError("A closing bracket is missing.")
    t = tokens[i]
    if t == "#(":
        values = [_number(v) for v in tokens[i + 1 : i + 4]]
        if len(values) < 3 or None in values or tokens[i + 4 : i + 5] != [")"]:
            raise ExpressionError("A colour needs three numbers, as in #(0.9 0.5 0.3).")
        return colour(tuple(values)), i + 5
    if t == ")":
        raise ExpressionError("There is a closing bracket too many.")
    if t != "(":
        if (v := _number(t)) is not None:
            return number(v), i + 1
        if t in COLOURS:
            return colour(COLOURS[t]), i + 1
        return Node(t), i + 1
    if i + 1 >= len(tokens) or tokens[i + 1] in ("(", ")", "#("):
        raise ExpressionError("A bracket must be followed by the name of a function.")
    name, args, i = tokens[i + 1], [], i + 2
    while i < len(tokens) and tokens[i] != ")":
        arg, i = _read(tokens, i, depth + 1)
        args.append(arg)
    if i >= len(tokens):
        raise ExpressionError(f"The closing bracket of « {name} » is missing.")
    return Node(name, tuple(args)), i + 1


def write(n: Node) -> str:
    """The expression on one line. Laying it out for reading is left to the screen that shows it."""
    if n.value is not None:
        if len(n.value) == 1:
            return f"{n.value[0]:.6g}"
        return COLOUR_NAMES.get(n.value) or f"#({' '.join(f'{v:.6g}' for v in n.value)})"
    return f"({n.name} {' '.join(map(write, n.args))})" if n.args else n.name


def tree(n: Node) -> list | float | dict:
    """The expression as plain lists, for the drawing library."""
    if n.value is not None:
        return n.value[0] if len(n.value) == 1 else {"rgb": list(n.value)}
    return [n.name, *map(tree, n.args)]


# ---- types


def type_of(n: Node) -> str:
    if n.value is not None:
        return NUMBER if len(n.value) == 1 else COLOUR
    if n.name in ("image", "free"):
        return COLOUR
    if n.name in PARTS and n.args:
        return PARTS[n.name]
    gene = GENES.get(n.name)
    if gene is None:
        raise ExpressionError(f"There is no function called « {n.name} ».")
    if gene.gives == ANY:
        return type_of(n.args[0]) if n.args else NUMBER
    return gene.gives


def slots(n: Node) -> tuple[str | Setting, ...]:
    """What each argument must be. For `at`, the first argument's own type. A constant has no arguments."""
    if n.value is not None:
        return ()
    if n.name == "image":
        return (NUMBER, NUMBER, COLOUR)
    if n.name in PARTS and n.args:
        return (PARTS[n.name],)
    if n.name == "free":
        return (COLOUR,)
    return tuple(type_of(n) if t == ANY else t for t in GENES[n.name].takes)


def check(root: Node) -> None:
    """Raise unless the expression is well formed, correctly typed and within the limits."""
    if root.name == "image":
        if [a.name for a in root.args] != list(PARTS) or any(len(a.args) != 1 for a in root.args):
            raise ExpressionError("An image has three parts: (form …), (light …) and (colour …), in this order.")
        for part in root.args:
            _check(part.args[0], PARTS[part.name], strict=True, parts=part.name != "form")
    elif root.name == "free":
        if len(root.args) != 1:
            raise ExpressionError("« free » takes one expression.")
        _check(root.args[0], COLOUR, strict=False, parts=False)
    else:
        raise ExpressionError("An expression starts with « image » or « free ».")
    m = measure(root)
    for what, limit in LIMITS.items():
        if m[what] > limit:
            raise ExpressionError(f"This expression is over the limit for {what}: {m[what]:g}, at most {limit}.")


def _check(n: Node, wanted: str, strict: bool, parts: bool) -> None:
    given = type_of(n)
    if strict and given != wanted:
        raise ExpressionError(f"« {write(n)[:60]} » gives a {given}, but a {wanted} is needed here.")
    if n.value is not None:
        return
    if n.name in ("image", "free") or (n.name in PARTS and n.args):
        raise ExpressionError(f"« {n.name} » cannot be inside another expression.")
    gene = GENES[n.name]
    if gene.part and not parts:
        raise ExpressionError(f"« {n.name} » can only be used in the light and colour parts.")
    if len(n.args) != len(gene.takes):
        raise ExpressionError(f"« {n.name} » takes {len(gene.takes)} arguments, not {len(n.args)}.")
    for a, slot in zip(n.args, slots(n)):
        if isinstance(slot, Setting):
            if a.value is None or len(a.value) != 1:
                raise ExpressionError(f"« {n.name} » needs a plain number here, not « {write(a)[:60]} ».")
            v = a.value[0]
            if not slot.min <= v <= slot.max or (slot.whole and v != int(v)):
                kind = "a whole number" if slot.whole else "a number"
                raise ExpressionError(f"« {n.name} » needs {kind} from {slot.min:g} to {slot.max:g}, not {v:g}.")
        else:
            # a drawn picture is an image of its own: the form around it means nothing inside
            _check(a, slot, strict, parts and slot != PICTURE and gene.gives != PICTURE)


# ---- walking and measuring


def walk(n: Node, path: Path = ()) -> Iterator[tuple[Path, Node]]:
    yield path, n
    for i, a in enumerate(n.args):
        yield from walk(a, (*path, i))


def get(n: Node, path: Path) -> Node:
    for i in path:
        n = n.args[i]
    return n


def put(n: Node, path: Path, new: Node) -> Node:
    if not path:
        return new
    i = path[0]
    return Node(n.name, (*n.args[:i], put(n.args[i], path[1:], new), *n.args[i + 1 :]))


def measure(root: Node) -> dict[str, float]:
    genes = [(len(p), n) for p, n in walk(root) if n.name in GENES and not (n.name in PARTS and n.args)]
    return {
        "size": len(genes),
        "depth": max((d for d, _ in genes), default=0),
        "cost": sum(GENES[n.name].cost for _, n in genes),
        "pictures": sum(GENES[n.name].gives == PICTURE and n.name != "photo" for _, n in genes),
        "growth": sum(n.name == "growth" for _, n in genes),
    }


def uses(root: Node, name: str) -> bool:
    return any(n.name == name for _, n in walk(root))
