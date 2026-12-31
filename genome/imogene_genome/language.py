# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""Expressions: reading, writing, checking and measuring them. They are data and are never run as code."""

import re
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, replace
from difflib import get_close_matches

from .catalogue import ANY, COLOUR, COLOUR_NAMES, COLOURS, GENES, LIMITS, MOTION, NUMBER, PICTURE, RHYTHMS, Gene, Setting, tidy

Path = tuple[int, ...]
Span = tuple[int, int]  # from one character of a text to another, the last not included
PHOTOS = ("photo", "photo2")  # the first, which gives an image its shape, and the second
PARTS = {"form": NUMBER, "light": NUMBER, "colour": COLOUR}


MISTAKES = {
    "too_long": "This expression is too long.",
    "unreadable": "I cannot read « {text} ».",
    "empty": "The expression is empty.",
    "after_end": "There is something after the end: « {text} ».",
    "too_deep": "This expression is nested too deeply.",
    "unclosed": "A closing bracket is missing.",
    "bad_colour": "A colour needs three numbers, as in #(0.9 0.5 0.3).",
    "extra_bracket": "There is a closing bracket too many.",
    "no_name": "A bracket must be followed by the name of a function.",
    "unclosed_name": "The closing bracket of « {name} » is missing.",
    "no_function": "There is no function called « {name} ».",
    "three_parts": "An image has three parts: (form …), (light …) and (colour …), in this order.",
    "free_one": "« free » takes one expression.",
    "one_rhythm": "« motion » takes one rhythm, as in (motion (breathe 0.5 0.6)).",
    "bad_start": "An expression starts with « image » or « free ».",
    "over_limit": "This expression is over the limit for {what}: {value:g}, at most {limit}.",
    "wrong_type": "« {text} » gives a {given}, but a {wanted} is needed here.",
    "not_inside": "« {name} » cannot be inside another expression.",
    "wrong_part": "« {name} » can only be used in the light and colour parts.",
    "not_repeated": "« {name} » can only be used in a move that is made again and again.",
    "not_named": "« {name} » can only be used in the first argument of « with ».",
    "arguments": "« {name} » takes {takes} arguments, not {given}.",
    "plain_number": "« {name} » needs a plain number here, not « {text} ».",
    "whole_range": "« {name} » needs a whole number from {least:g} to {most:g}, not {value:g}.",
    "range": "« {name} » needs a number from {least:g} to {most:g}, not {value:g}.",
    "few_genes": "Nothing can be grown with so few genes.",
}


class ExpressionError(ValueError):
    """The text or the tree is not a valid expression. The message is for the person who wrote it.

    `code` and `about` say the same thing as data, for a program that speaks another language. `at` is where in the
    text the mistake is, and `nearest` a word that may have been meant."""

    def __init__(self, code: str, path: Path = (), at: Span | None = None, nearest: str | None = None, **about: str | float) -> None:
        super().__init__(MISTAKES[code].format(**about))
        self.code, self.about, self.path, self.at, self.nearest = code, about, path, at, nearest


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


# ---- motion, the last part of an image, which may be left out


def _moves(root: Node) -> bool:
    return root.name in ("image", "free") and len(root.args) > 1 and root.args[-1].name == MOTION and bool(root.args[-1].args)


def motion(root: Node) -> Node | None:
    """How an image is written to move: its rhythm, with its pace and its reach. None where nothing is written."""
    return root.args[-1].args[0] if _moves(root) else None


def still(root: Node) -> Node:
    """An image without its motion. What is drawn, bred and measured is this."""
    return Node(root.name, root.args[:-1]) if _moves(root) else root


def moving(root: Node, rhythm: Node | None) -> Node:
    """An image with this motion instead of its own."""
    image = still(root)
    return Node(image.name, (*image.args, Node(MOTION, (rhythm,)))) if rhythm else image


# ---- reading and writing

_TOKEN = re.compile(r"\s*(?:;[^\n]*\n\s*)*(#\(|\(|\)|[^\s();#]+|$)")
_MAX_TEXT = 20_000


@dataclass(frozen=True)
class Reading:
    """An expression, and where each of its parts stands in the text."""

    node: Node
    places: dict[Path, Span]


@dataclass(frozen=True)
class _Token:
    text: str
    at: Span


def read(text: str) -> Node:
    """Parse and check an expression."""
    return parse(text).node


def parse(text: str) -> Reading:
    """Parse and check an expression, keeping where its parts are. A mistake says where it is too."""
    places: dict[Path, Span] = {}
    node = _whole(text, places)
    try:
        check(node)
    except ExpressionError as e:
        start, end = places[e.path]
        name = get(node, e.path).name
        # what is wrong with a function is shown on its name, rather than on all it holds
        named = text.find(name, start, end) if name and e.code in _ABOUT_A_NAME else -1
        e.at = (start, end) if named < 0 else (named, named + len(name))
        raise
    return Reading(node, places)


def lisp(text: str) -> Node:
    """What is written, whatever its words mean. Nobody has checked it."""
    return _whole(text, {})


def _whole(text: str, places: dict[Path, Span]) -> Node:
    if len(text) > _MAX_TEXT:
        raise ExpressionError("too_long")
    tokens, at = [], 0
    while at < len(text):
        m = _TOKEN.match(text, at)
        if not m:
            raise ExpressionError("unreadable", at=(at, len(text)), text=text[at : at + 12].strip())
        if m.group(1):
            tokens.append(_Token(m.group(1), m.span(1)))
        at = m.end() if m.end() > at else at + 1
    if not tokens:
        raise ExpressionError("empty")
    node, rest = _read(tokens, 0, (), places)
    if rest != len(tokens):
        raise ExpressionError("after_end", at=(tokens[rest].at[0], len(text)), text=tokens[rest].text)
    return node


_ABOUT_A_NAME = ("no_function", "arguments", "not_inside", "wrong_part", "not_repeated", "not_named", "bad_start", "three_parts", "free_one", "one_rhythm")


def _number(token: str) -> float | None:
    return float(token) if re.fullmatch(r"[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d{1,2})?", token) else None


def _read(tokens: list[_Token], i: int, path: Path, places: dict[Path, Span]) -> tuple[Node, int]:
    if i >= len(tokens):
        raise ExpressionError("unclosed", at=tokens[-1].at)
    t, at = tokens[i].text, tokens[i].at
    if len(path) > LIMITS["depth"] + 4:
        raise ExpressionError("too_deep", at=at)
    places[path] = at
    if t == "#(":
        values = [_number(v.text) for v in tokens[i + 1 : i + 4]]
        if len(values) < 3 or None in values or [v.text for v in tokens[i + 4 : i + 5]] != [")"]:
            raise ExpressionError("bad_colour", at=at)
        places[path] = (at[0], tokens[i + 4].at[1])
        return colour(tuple(values)), i + 5
    if t == ")":
        raise ExpressionError("extra_bracket", at=at)
    if t != "(":
        if (v := _number(t)) is not None:
            return number(v), i + 1
        if t in COLOURS:
            return colour(COLOURS[t]), i + 1
        return Node(t), i + 1
    if i + 1 >= len(tokens) or tokens[i + 1].text in ("(", ")", "#("):
        raise ExpressionError("no_name", at=at)
    name, args, i = tokens[i + 1], [], i + 2
    while i < len(tokens) and tokens[i].text != ")":
        arg, i = _read(tokens, i, (*path, len(args)), places)
        args.append(arg)
    if i >= len(tokens):
        raise ExpressionError("unclosed_name", at=name.at, name=name.text)
    places[path] = (at[0], tokens[i].at[1])
    return Node(name.text, tuple(args)), i + 1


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
    if n.name in RHYTHMS or (n.name == MOTION and n.args):
        return MOTION
    gene = GENES.get(n.name)
    if gene is None:
        raise ExpressionError("no_function", name=n.name)
    if gene.gives == ANY:
        i = gene.takes.index(ANY)
        return type_of(n.args[i]) if len(n.args) > i else NUMBER
    return gene.gives


def slots(n: Node) -> tuple[str | Setting, ...]:
    """What each argument must be. Where any type will do, that of the first such argument. A constant has no arguments."""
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
    whole, root = root, still(root)
    if root.name in ("image", "free"):
        _known(root)
    if root.name == "image":
        if [a.name for a in root.args] != list(PARTS) or any(len(a.args) != 1 for a in root.args):
            raise ExpressionError("three_parts")
        for i, part in enumerate(root.args):
            _check(part.args[0], PARTS[part.name], (i, 0), strict=True, scope=Scope(parts=part.name != "form"))
    elif root.name == "free":
        if len(root.args) != 1:
            raise ExpressionError("free_one")
        _check(root.args[0], COLOUR, (0,), strict=False, scope=Scope())
    else:
        raise ExpressionError("bad_start", nearest=_nearest(root.name, ("image", "free")))
    if whole is not root:
        _check_motion(whole.args[-1], (len(root.args),))
    m = measure(root)
    for what, limit in LIMITS.items():
        if m[what] > limit:
            raise ExpressionError("over_limit", what=what, value=m[what], limit=limit)


def _check_motion(part: Node, path: Path) -> None:
    if len(part.args) != 1 or part.args[0].value is not None:
        raise ExpressionError("one_rhythm", path)
    n, path = part.args[0], (*path, 0)
    if n.name not in RHYTHMS:
        raise ExpressionError("no_function", path, nearest=_nearest(n.name, RHYTHMS), name=n.name)
    _check_count(n, RHYTHMS[n.name], path)
    for i, (a, slot) in enumerate(zip(n.args, RHYTHMS[n.name].takes)):
        _check_setting(n, a, slot, (*path, i))


def _nearest(word: str, words: Iterable[str]) -> str | None:
    return next(iter(get_close_matches(word, words, 1)), None)


def _of_motion(root: Node, path: Path, n: Node) -> bool:
    """Whether this belongs to a motion, wherever it is: one out of its place is said to be so, not to be unknown."""
    return (n.name == MOTION and bool(n.args)) or (n.name in RHYTHMS and get(root, path[:-1]).name == MOTION)


def _known(root: Node) -> None:
    """Raise at the first name that is no function, with the one that may have been meant."""
    for path, n in walk(root):
        if path and n.value is None and n.name not in GENES and n.name not in (*PARTS, "image", "free") and not _of_motion(root, path, n):
            # a word on its own is a colour, or a function that takes nothing
            words = (g.name for g in GENES.values() if g.takes) if n.args else (*(g.name for g in GENES.values() if not g.takes), *COLOURS)
            if root.name == "image" and len(path) == 1:
                words = (*PARTS, MOTION)
            raise ExpressionError("no_function", path, nearest=_nearest(n.name, words), name=n.name)


@dataclass(frozen=True)
class Scope:
    """What the words that need another around them can mean at some place."""

    parts: bool = False  # the form, in the light and colour parts of an image
    repeated: bool = False  # `start`, in a move made again and again
    named: bool = False  # `it`, in what `with` is about


def within(scope: Scope, gene: Gene, kind: str | Setting, i: int) -> Scope:
    """What can be said in one argument of a gene, and of which kind it is, from what can be said where the gene is."""
    if PICTURE in (gene.gives, kind):
        # a drawn picture is an image of its own: the form around it means nothing inside, nor does a move
        scope = Scope(named=scope.named)
    if i == gene.repeats:
        return replace(scope, repeated=True)
    return replace(scope, named=True) if gene.name == "with" and i == 0 else scope


def scope_at(root: Node, path: Path) -> Scope:
    """What can be said at a place in an image."""
    scope = Scope(parts=root.name == "image" and path[0] > 0)
    first = 2 if root.name == "image" else 1
    for k in range(first, len(path)):
        scope = within(scope, GENES[(n := get(root, path[:k])).name], slots(n)[path[k]], path[k])
    return scope


_OUTSIDE = {"repeat": "not_repeated", "with": "not_named"}


def fits(gene: Gene, scope: Scope) -> bool:
    """Whether a gene means something there."""
    return (scope.parts or not gene.part) and {"": True, "repeat": scope.repeated, "with": scope.named}[gene.within]


def _check(n: Node, wanted: str, path: Path, strict: bool, scope: Scope) -> None:
    if n.name == MOTION and n.args:
        raise ExpressionError("not_inside", path, name=n.name)
    given = type_of(n)
    if strict and given != wanted:
        raise ExpressionError("wrong_type", path, text=write(n)[:60], given=given, wanted=wanted)
    if n.value is not None:
        return
    if n.name in ("image", "free") or (n.name in PARTS and n.args):
        raise ExpressionError("not_inside", path, name=n.name)
    gene = GENES[n.name]
    if not fits(gene, scope):
        raise ExpressionError(_OUTSIDE.get(gene.within, "wrong_part"), path, name=n.name)
    _check_count(n, gene, path)
    for i, (a, slot) in enumerate(zip(n.args, slots(n))):
        if isinstance(slot, Setting):
            _check_setting(n, a, slot, (*path, i))
        else:
            _check(a, slot, (*path, i), strict, within(scope, gene, slot, i))


def _check_count(n: Node, gene: Gene, path: Path) -> None:
    if len(n.args) != len(gene.takes):
        raise ExpressionError("arguments", path, name=n.name, takes=len(gene.takes), given=len(n.args))


def _check_setting(n: Node, a: Node, slot: Setting, path: Path) -> None:
    if a.value is None or len(a.value) != 1:
        raise ExpressionError("plain_number", path, name=n.name, text=write(a)[:60])
    v = a.value[0]
    if not slot.min <= v <= slot.max or (slot.whole and v != int(v)):
        raise ExpressionError("whole_range" if slot.whole else "range", path, name=n.name, least=slot.min, most=slot.max, value=v)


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
        "cost": cost(root),
        "pictures": sum((GENES[n.name].gives == PICTURE and n.name not in PHOTOS) or GENES[n.name].softens for _, n in genes),
        "growth": sum(GENES[n.name].grows for _, n in genes),
    }


def cost(root: Node) -> float:
    """What an expression takes to draw. What is worked out again at another place counts again, as in a move that is
    repeated or a value that has a name; at the same place it is worked out once, and a picture is drawn once."""
    numbers: dict[tuple, int] = {}  # the same number for the same expression, wherever it stands
    own: dict[int, int] = {}
    done: set[tuple] = set()
    total, far = 0.0, 10 * LIMITS["cost"]

    def known(n: Node) -> int:
        if id(n) not in own:
            own[id(n)] = numbers.setdefault((n.name, n.value, *map(known, n.args)), len(numbers))
        return own[id(n)]

    def moved(by: Node, place: tuple, start: tuple) -> tuple:
        return {"here": place, "start": start}.get(by.name, (known(by), place, start))

    def visit(n: Node, place: tuple, start: tuple, named: tuple) -> None:
        nonlocal total
        if total > far:
            return  # moves within moves could keep one counting for ever
        gene = GENES.get(n.name)
        if gene is None or (n.name in PARTS and n.args):
            for a in n.args:
                visit(a, place, start, named)
            return
        if gene.gives == PICTURE:
            place = start = ()
        key = (known(n), place, start, named)
        if key in done:
            return
        done.add(key)
        total += gene.cost
        if n.name == "it" and named:
            visit(named[0], place, start, named[1])
        elif n.name == "with":
            visit(n.args[0], place, start, (n.args[1], named))
        elif n.name == "at":
            visit(n.args[1], place, start, named)
            visit(n.args[0], moved(n.args[1], place, start), start, named)
        elif gene.repeats is not None:
            move, steps = n.args[gene.repeats], int(n.args[gene.repeats + 1].value[0])
            at = place
            for i in range(steps):
                total += 1  # to add an echo, or to see how far one has gone
                for a in n.args[: gene.repeats]:
                    visit(a, at, start, named)
                if gene.repeats and i == steps - 1:
                    break  # the last echo is heard where it is
                visit(move, at, place, named)
                at = moved(move, at, place)
        else:
            for a in n.args:
                visit(a, place, start, named)

    visit(root, (), (), ())
    return total


def photos(root: Node) -> int:
    """How many photos an expression was made for."""
    return max((i + 1 for i, name in enumerate(PHOTOS) if uses(root, name)), default=0)


def outline(n: Node) -> str:
    """An expression without its constants. Two that differ only by those are of one kind."""
    if n.value is not None:
        return "#" if len(n.value) == 3 else "0"
    return f"({' '.join((n.name, *map(outline, n.args)))})" if n.args else n.name


def uses(root: Node, name: str) -> bool:
    return any(n.name == name for _, n in walk(root))


def leads_on(n: Node) -> bool:
    """Whether a move goes on from where it is and leads somewhere else, so that making it again is worth it."""

    def stays(n: Node) -> bool:
        return n.name == "here" or (n.name == "at" and all(map(stays, n.args)))

    def fixed(n: Node) -> bool:  # the same at every step
        return n.value is not None or n.name == "start" or (any(a.value is None for a in n.args) and all(map(fixed, n.args)))

    def goes_on(n: Node) -> bool:
        if n.name == "at":
            return goes_on(n.args[1]) and not fixed(n.args[0])
        return n.name == "here" or any(map(goes_on, n.args))

    return goes_on(n) and not stays(n)


def calls(n: Node) -> bool:
    """Whether what « with » has named is used for something, and not only what another « with » inside has named."""

    def used(n: Node) -> bool:
        return n.name == "it" or any(map(used, n.args[1:] if n.name == "with" else n.args))

    return n.name != "it" and used(n)


def idle(root: Node) -> int:
    """How many moves are made again for nothing, and how many names are given and never used."""
    genes = [(n, GENES[n.name]) for _, n in walk(root) if n.name in GENES and n.args and n.name not in PARTS]
    return sum((g.repeats is not None and not leads_on(n.args[g.repeats])) or (g.name == "with" and not calls(n.args[0])) for n, g in genes)
