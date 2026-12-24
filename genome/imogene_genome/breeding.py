# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""New expressions: from chance, from one parent, or from two.

Everything random comes from the `random.Random` given by the caller, so a brood can be bred again exactly.
A branch is only ever replaced by one that gives the same type, so every child is a valid expression.
"""

import math
from collections.abc import Callable, Collection, Sequence
from dataclasses import dataclass, field
from random import Random

from .catalogue import ANY, COLOUR, COLOUR_NAMES, GENES, NUMBER, PICTURE, PLACE, SHADES, Gene, Setting, neighbours
from .language import (
    PARTS,
    PHOTOS,
    ExpressionError,
    Node,
    Path,
    check,
    colour,
    get,
    image,
    number,
    photos,
    put,
    slots,
    type_of,
    uses,
    walk,
    write,
)

# Genes so recognisable that they take over a pool when there are several in one image.
STRONG = frozenset({"petals", "tile", "spiral", "shell", "seeds", "chevrons", "tents", "julia"})
MOST_STRONG = 2
TRIES = 60


@dataclass(frozen=True)
class Change:
    """One thing that happened at a birth, so that the family tree can explain a likeness."""

    what: str  # replaced, nudged, exchanged, wrapped, shortened, copied, part, grafted, mixed
    before: str = ""
    after: str = ""
    parent: int | None = None  # which parent it came from, when there are two


@dataclass(frozen=True)
class Birth:
    expression: Node
    parents: tuple[int, ...] = ()
    changes: tuple[Change, ...] = field(default=())


@dataclass(frozen=True)
class Rules:
    """What a brood may contain."""

    photos: int = 0  # how many photos the images are made from, 0 to 2; every image uses one at least
    keep: frozenset[str] = frozenset()  # parts that stay as they are: form, light, colour
    genes: frozenset[str] | None = None  # the genes allowed; None for all
    boldness: float = 0.4  # from 0, stay close, to 1, surprise me


SHAPES = ("island", "horizon")  # genes that draw one large shape
GROWING = tuple(g.name for g in GENES.values() if g.grows)
CENTRED = ("shell", "seeds", "spiral", "swirl")  # genes that wind around a centre
TEXTURES = ("noise", "ridged", "cells", "veins", "chevrons", "tents")  # genes that cover the whole image evenly


# ---- from chance


class _Grower:
    def __init__(self, rng: Random, rules: Rules):
        self.rng, self.rules = rng, rules
        self.bare = True  # whether a large shape may be grown on its own, without what makes it a subject

    def allowed(self, want: str, depth: int, parts: bool) -> list[Gene]:
        found = []
        for g in GENES.values():
            if g.gives not in (want, ANY) or (g.part and not parts):
                continue
            if self.rules.genes is not None and g.name not in self.rules.genes and g.name not in ("here", "form"):
                continue
            if g.name in PHOTOS[self.rules.photos :]:
                continue
            if g.name in SHAPES and not self.bare:
                continue
            if PICTURE in g.takes and not (self.rules.photos or self.can("draw") or any(map(self.can, GROWING))):
                continue  # no picture could be made for it
            if depth >= max((_floor(t, want, self.rules.photos > 0) for t in g.takes if isinstance(t, str)), default=-1) + 1:
                found.append(g)
        return found

    def grow(self, want: str, depth: int, parts: bool = False, constants: bool = True) -> Node:
        rng = self.rng
        genes = self.allowed(want, depth, parts)
        leaves = [g for g in genes if all(isinstance(t, Setting) for t in g.takes)]
        if want == COLOUR and (depth <= 0 or (constants and rng.random() < 0.2)):
            return colour(rng.choice(SHADES).rgb)
        if want == NUMBER and constants and rng.random() < 0.08:
            return number(rng.random())
        if leaves and (depth <= 0 or rng.random() < 0.18):
            genes = leaves
        if not genes:  # the genes allowed give nothing of this type
            return colour(rng.choice(SHADES).rgb) if want == COLOUR else number(round(rng.random(), 3))
        weights = [2.0 if g.part or g.name in PHOTOS else g.weight for g in genes]
        return self.fill(rng.choices(genes, weights)[0], want, depth, parts)

    def fill(self, gene: Gene, want: str, depth: int, parts: bool) -> Node:
        parts = parts and gene.gives != PICTURE
        shades = iter(self.harmony(gene.takes.count(COLOUR))) if gene.harmony else None
        args: list[Node] = []
        for t in gene.takes:
            if isinstance(t, Setting):
                args.append(self.setting(t))
                continue
            t = want if t == ANY else t
            if t == COLOUR and shades and (depth < 3 or self.rng.random() < 0.85):
                args.append(colour(next(shades)))
            else:
                varied = any(a.value is None for a, s in zip(args, gene.takes) if s == NUMBER)
                args.append(self.grow(t, depth - 1, parts, constants=varied))
        node = Node(gene.name, tuple(args))
        return self.elsewhere(node) if gene.name in CENTRED else node

    def elsewhere(self, n: Node) -> Node:
        """Often move what winds around a centre away from the middle, or make many of it."""
        roll = self.rng.random()
        name = "scatter" if roll < 0.3 else "shift"
        if roll > 0.75 or not self.can(name):
            return n
        around = lambda place: Node(name, (place, *map(self.setting, GENES[name].takes[1:])))
        if GENES[n.name].gives == PLACE:
            return Node(n.name, (around(n.args[0]), *n.args[1:]))
        return Node("at", (n, around(Node("here")))) if self.can("at") else n

    def setting(self, s: Setting) -> Node:
        rng = self.rng
        if s.whole:
            return number(rng.randint(int(s.min), int(s.max)))
        if s.min > 0 and s.max / s.min > 4:
            return number(round(math.exp(rng.uniform(math.log(s.min), math.log(s.max))), 3))
        return number(round(rng.uniform(s.min, s.max), 3))

    def harmony(self, count: int, hue: float | None = None, quiet: bool = False) -> list[tuple[float, float, float]]:
        """Named colours that belong together: one family of hues, from dark to light, sometimes with one accent.
        Quiet colours are muted and have no accent, to surround something else."""
        rng = self.rng
        hue = rng.uniform(-math.pi, math.pi) if hue is None else hue
        width = rng.choice((0.5, 0.8, 1.2))
        apart = lambda s, h: abs(math.remainder(s.hue - h, math.tau))
        # pure screen colours shout; they appear, but seldom
        calm = [s for s in SHADES if (s.strength < 0.09 if quiet else 0.02 < s.strength < 0.17 or rng.random() < 0.12)]
        family = [s for s in calm if s.light < 0.3 or s.light > 0.93 or apart(s, hue) < width]
        accent = [s for s in calm if s.strength > 0.08 and apart(s, hue + math.pi) < 0.6]
        lights = [0.22 + 0.74 * (i + rng.uniform(0.1, 0.9)) / count for i in range(count)]
        chosen = [rng.choice(sorted(family, key=lambda s: abs(s.light - want))[:4]) for want in lights]
        if accent and not quiet and rng.random() < 0.35:
            i = rng.randrange(count)
            chosen[i] = min(accent, key=lambda s: abs(s.light - lights[i]) + rng.random() * 0.1)
        if rng.random() < 0.4:
            chosen.reverse()
        return [s.rgb for s in chosen]

    # a first generation follows a few plans, because a tree of pure chance is rarely worth looking at
    def image(self) -> Node:
        rng, photo = self.rng, self.rules.photos > 0
        # with two photos, one gives the form and the other the colours
        one, other = rng.sample(PHOTOS, 2) if self.rules.photos == 2 else (PHOTOS[0],) * 2
        self.bare = False
        growing = [GENES[g] for g in GROWING if self.can(g)]
        plan = rng.random()
        if photo and plan < 0.55 and self.can("tone"):
            form = Node("tone", (self.photo(one),))
            if plan < 0.3 and self.can("at"):
                form = Node("at", (form, self.grow(PLACE, 2)))
        elif plan > (0.7 if photo else 0.76) and growing and self.can("tone"):
            # tissue can draw a photo, being fine or broad, full or bare, as it is dark or light; coral is too sparse
            drawn = photo and [g for g in growing if g.name != "reef"] if self.can("gate") else []
            gene = rng.choices(drawn or growing, [g.weight for g in drawn or growing])[0]
            grown = self.fill(gene, PICTURE, 3, False)
            if drawn:
                if gene.name == "stripes" and self.can("blur"):  # they flow around what is seen, not around its grain
                    tone = Node("tone", (Node("blur", (Node(one), number(round(rng.uniform(0.02, 0.06), 3)))),))
                else:
                    tone = Node("gate", (Node("tone", (self.photo(one),)), number(round(rng.uniform(0.35, 0.55), 3))))
                grown = put(grown, (0,), tone)
            form = Node("tone", (grown,))
        elif plan > 0.4 and self.can("at"):
            form = Node("at", (self.grow(NUMBER, 3, constants=False), self.grow(PLACE, 3)))
        else:
            form = self.grow(NUMBER, 4, constants=False)

        # a subject: the form fills one large shape, and what is around it stays calm. An empty shape in flat colours
        # looks cut out of paper (Harley, 2026-12-22), so it always has texture inside, relief, and related colours
        subject = None
        shapes = [g for g in SHAPES if self.can(g)]
        if shapes and all(map(self.can, ("blend", "noise", "relief"))) and rng.random() < (0.12 if photo else 0.33):
            if not textured(form):
                texture = GENES[rng.choice([g for g in TEXTURES if self.can(g)])]
                place = self.grow(PLACE, 2) if self.can("at") else None
                form = Node(texture.name, tuple(map(self.setting, texture.takes)))
                form = Node("at", (form, place)) if place else form
            shape = GENES[rng.choices(shapes, [GENES[g].weight for g in shapes])[0]]
            subject = Node(shape.name, tuple(map(self.setting, shape.takes)))
            calm = Node("noise", (number(round(rng.uniform(0.6, 1.1), 3)), self.setting(GENES["noise"].takes[1])))
            form = Node("blend", (calm, form, subject))

        plan = rng.random()
        relief = Node("relief", (Node("form"), self.setting(GENES["relief"].takes[1]), self.setting(GENES["relief"].takes[2])))
        if subject or (plan < 0.5 and self.can("relief")):
            light = relief
        elif plan < 0.6 and self.can("ink"):
            light = Node("ink", (Node("form"), self.setting(GENES["ink"].takes[1])))
        elif plan < 0.8:
            light = number(0.8)
        else:
            light = self.grow(NUMBER, 2, parts=True, constants=False)

        plan = rng.random()
        guide = Node(rng.choice(("form", "form", "inner"))) if plan < 0.6 else self.grow(NUMBER, 2, parts=True, constants=False)
        if not self.can("palette") or plan > 0.93:
            return image(form, light, self.grow(COLOUR, 2, parts=True))
        hue = rng.uniform(-math.pi, math.pi)
        col = Node("palette", (Node("form") if subject else guide, *map(colour, self.harmony(3, hue))))
        plan = rng.random()
        if photo and plan < 0.75 and self.can("look"):
            seen = Node("look", (self.photo(other),))
            seen = Node("at", (seen, self.grow(PLACE, 2, parts=True))) if plan < 0.5 and self.can("at") else seen
            # two photos may both be seen, one through the other
            behind = Node("look", (self.photo(one),)) if one != other else col
            mixed = self.can("dissolve") and rng.random() < (0.4 if one == other else 0.6)
            col = Node("dissolve", (seen, behind, Node("form"))) if mixed else seen
        elif subject and self.can("dissolve") and plan < 0.8:
            around = Node("palette", (Node("form"), *map(colour, self.harmony(3, hue + rng.choice((0, 0, math.pi)), quiet=True))))
            col = Node("dissolve", (around, col, subject))
        elif plan < 0.25 and self.can("shade"):
            col = Node("shade", (col, Node("inner")))
        elif plan < 0.4 and self.can("dissolve"):
            col = Node("dissolve", (col, colour(self.harmony(1)[0]), Node("inner")))
        return image(form, light, col)

    def photo(self, which: str) -> Node:
        """A photo, sometimes painted, engraved, softened or reduced to its outlines."""
        roll, photo = self.rng.random(), Node(which)
        for gene, share in (("strokes", 0.2), ("engraving", 0.16), ("edges", 0.08), ("blur", 0.1)):
            if roll < share and self.can(gene):
                return Node(gene, (photo, *map(self.setting, GENES[gene].takes[1:])))
            roll -= share
        return photo

    def can(self, gene: str) -> bool:
        return self.rules.genes is None or gene in self.rules.genes


def textured(n: Node) -> bool:
    """Whether an expression has detail of its own, rather than a gradient or one large shape."""
    return any(uses(n, g) for g in (*TEXTURES, "shell", "seeds", "julia", *PHOTOS, *GROWING))


def _floor(t: str, want: str, photo: bool) -> int:
    """The least depth from which a value of this type can be grown."""
    return {PICTURE: 0 if photo else 1}.get(want if t == ANY else t, 0)


def _acceptable(n: Node, rules: Rules) -> bool:
    try:
        check(n)
    except ExpressionError:
        return False
    if rules.photos and not photos(n):
        return False
    return sum(m.name in STRONG for _, m in walk(n)) <= MOST_STRONG


def _until(make: Callable[[], Birth], rules: Rules, seen: Collection[str] = ()) -> Birth | None:
    for _ in range(TRIES):
        b = make()
        if _acceptable(b.expression, rules) and write(b.expression) not in seen:
            return b
    return None


# ---- from one parent, after Sims 1991


def _places(root: Node, rules: Rules) -> list[tuple[Path, str | Setting, Node]]:
    """Every position that may change, with what it must hold."""
    found = []

    def visit(n: Node, path: Path) -> None:
        for i, (a, slot) in enumerate(zip(n.args, slots(n))):
            here = (*path, i)
            if root.name == "image" and len(path) == 0:
                if a.name not in rules.keep:
                    visit(a, here)
                continue
            found.append((here, slot, a))
            visit(a, here)

    visit(root, ())
    return found


def _in_parts(root: Node, path: Path) -> bool:
    return root.name == "image" and path[0] > 0


def _nudge(n: Node, slot: str | Setting, rng: Random, boldness: float) -> Node:
    if len(n.value) == 3:
        if n.value in COLOUR_NAMES and rng.random() < 0.7:
            return colour(rng.choice(neighbours(n.value)).rgb)
        return colour(tuple(min(1.0, max(0.0, round(v + rng.gauss(0, 0.12), 3))) for v in n.value))
    v, lo, hi = n.value[0], 0.0, 1.0
    if isinstance(slot, Setting):
        lo, hi = slot.min, slot.max
        if slot.seed:
            return number(rng.randint(int(lo), int(hi)))
        if slot.whole:
            return number(min(hi, max(lo, v + rng.choice((-2, -1, 1, 2)))))
    return number(min(hi, max(lo, round(v + rng.gauss(0, (hi - lo) * (0.06 + 0.15 * boldness)), 3))))


def _mutate_once(root: Node, rng: Random, rules: Rules) -> tuple[Node, Change] | None:
    places = _places(root, rules)
    if not places:
        return None
    grower = _Grower(rng, rules)
    path, slot, n = rng.choice(places)
    if n.value is not None and (isinstance(slot, Setting) or rng.random() < 0.8):
        what, new = "nudged", _nudge(n, slot, rng, rules.boldness)
    elif isinstance(slot, Setting):
        return None
    else:
        parts, roll = _in_parts(root, path), rng.random()
        same = [a for a, s in zip(n.args, slots(n)) if not isinstance(s, Setting) and type_of(a) == slot] if n.args else []
        if roll < 0.14 + 0.18 * rules.boldness:
            what, new = "replaced", grower.grow(slot, 2, parts)
        elif roll < 0.5 and n.args:
            alike = [g for g in GENES.values() if g.name != n.name and n.name in GENES and _alike(g, GENES[n.name]) and grower.can(g.name)]
            if not alike:
                return None
            gene = rng.choices(alike, [g.weight + 0.1 for g in alike])[0]
            args = tuple(grower.setting(t) if isinstance(t, Setting) and t != u else a for a, t, u in zip(n.args, gene.takes, GENES[n.name].takes))
            what, new = "exchanged", Node(gene.name, args)
        elif roll < 0.66:
            wrapping = [g for g in grower.allowed(slot, 2, parts) if slot in g.takes or g.gives == ANY]
            if not wrapping:
                return None
            shell = grower.fill(rng.choices(wrapping, [g.weight for g in wrapping])[0], slot, 2, parts)
            holes = [i for i, s in enumerate(slots(shell)) if s == slot]
            what, new = "wrapped", put(shell, (rng.choice(holes),), n)
        elif roll < 0.86 and same:
            what, new = "shortened", rng.choice(same)
        else:
            others = [m for p, s, m in places if s == slot and m != n]
            if not others:
                return None
            what, new = "copied", rng.choice(others)
    if new == n:
        return None
    return put(root, path, new), Change(what, write(n), write(new))


def _alike(a: Gene, b: Gene) -> bool:
    """Whether one can take the other's place, arguments and all."""
    kinds = lambda g: [t if isinstance(t, str) else "setting" for t in g.takes]
    return a.gives == b.gives and kinds(a) == kinds(b)


def mutate(root: Node, rng: Random, rules: Rules = Rules()) -> Birth | None:
    """A child of one parent, or None if nothing acceptable was found."""

    def attempt() -> Birth:
        n, changes = root, []
        for _ in range(1 + sum(rng.random() < 0.15 + 0.6 * rules.boldness for _ in range(3))):
            if step := _mutate_once(n, rng, rules):
                n = step[0]
                changes.append(step[1])
        return Birth(n, (0,), tuple(changes))

    return _until(attempt, rules, {write(root)})


# ---- from two parents


def _mix(a: Node, b: Node, rng: Random, taken: list[tuple[Node, Node]]) -> Node:
    """Sims' first mating: where the two agree, keep; where they differ, take either."""
    if a == b:
        return a
    if a.name == b.name and a.args and len(a.args) == len(b.args):
        return Node(a.name, tuple(_mix(x, y, rng, taken) for x, y in zip(a.args, b.args)))
    if rng.random() < 0.5 and type_of(a) == type_of(b):
        taken.append((a, b))
        return b
    return a


def mate(a: Node, b: Node, rng: Random, rules: Rules = Rules()) -> Birth | None:
    """A child of two parents. Parts that are kept come from the first."""

    def attempt() -> Birth:
        roll = rng.random()
        both = a.name == b.name == "image"
        free = [i for i, part in enumerate(PARTS) if part not in rules.keep]
        if both and roll < 0.4 and free:
            i = rng.choice(free)
            return Birth(put(a, (i,), b.args[i]), (0, 1), (Change("part", write(a.args[i]), write(b.args[i]), 1),))
        if roll < 0.6 and (not both or not rules.keep) and a.name == b.name:
            taken: list[tuple[Node, Node]] = []
            child = _mix(a, b, rng, taken)
            return Birth(child, (0, 1), tuple(Change("mixed", write(x), write(y), 1) for x, y in taken))
        places = [(p, s, n) for p, s, n in _places(a, rules) if not isinstance(s, Setting)]
        if not places:
            return Birth(a)
        path, slot, old = rng.choice(places)
        gifts = [n for _, s, n in _places(b, Rules()) if s == slot and n != old]
        if not gifts:
            return Birth(a)
        gift = rng.choice(gifts)
        return Birth(put(a, path, gift), (0, 1), (Change("grafted", write(old), write(gift), 1),))

    return _until(attempt, rules, {write(a), write(b)})


# ---- a brood


def first(count: int, rng: Random, rules: Rules = Rules()) -> list[Birth]:
    """A first generation, from chance."""
    grower, brood, seen = _Grower(rng, rules), [], set()
    while len(brood) < count:
        for _ in range(TRIES):
            b = _until(lambda: Birth(grower.image()), rules, seen)
            if b is None or all(uses(b.expression, p) for p in PHOTOS[: rules.photos]):
                break  # both photos are there from the start, unless the genes allowed cannot bring them together
        if b is None:
            raise ExpressionError("few_genes")
        seen.add(write(b.expression))
        brood.append(b)
    return brood


def breed(parents: Sequence[Node], count: int, rng: Random, rules: Rules = Rules()) -> list[Birth]:
    """Children of the chosen images. `parents` in each birth are positions in the list given here."""
    if not parents:
        return first(count, rng, rules)
    brood: list[Birth] = []
    seen = {write(p) for p in parents}
    for _ in range(count * 4):
        if len(brood) == count:
            break
        i = rng.randrange(len(parents))
        others = [j for j in range(len(parents)) if j != i]
        if others and rng.random() < 0.6:
            j = rng.choice(others)
            b = mate(parents[i], parents[j], rng, rules)
            who = (i, j)
            # a mating may also mutate, more often when the person asks for surprises
            if b and rng.random() < 0.2 + 0.4 * rules.boldness and (m := mutate(b.expression, rng, rules)):
                b = Birth(m.expression, b.parents, b.changes + m.changes)
        else:
            b, who = mutate(parents[i], rng, rules), (i,)
        if b is None or write(b.expression) in seen:
            continue
        seen.add(write(b.expression))
        brood.append(Birth(b.expression, who, b.changes))
    return brood
