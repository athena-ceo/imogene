# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""New expressions: from chance, from one parent, or from two.

Everything random comes from the `random.Random` given by the caller, so a brood can be bred again exactly.
A branch is only ever replaced by one that gives the same type, so every child is a valid expression.
"""

import math
from collections.abc import Callable, Collection, Sequence
from dataclasses import dataclass, field
from random import Random

from .catalogue import ANY, COLOUR, COLOUR_NAMES, GENES, NUMBER, PICTURE, PLACE, SHADES, TRUTH, Gene, Setting, neighbours
from .language import (
    PARTS,
    PHOTOS,
    ExpressionError,
    Node,
    Path,
    Scope,
    calls,
    check,
    colour,
    fits,
    get,
    idle,
    image,
    leads_on,
    number,
    outline,
    photos,
    put,
    scope_at,
    slots,
    still,
    type_of,
    uses,
    walk,
    within,
    write,
)
from .living import Rule

# Genes so recognisable that they take over a pool when there are several in one image.
STRONG = frozenset({"petals", "tile", "spiral", "shell", "seeds", "chevrons", "tents", "julia"})
MOST_STRONG = 2
TRIES = 60


@dataclass(frozen=True)
class Change:
    """One thing that happened at a birth, so that the family tree can explain a likeness."""

    what: str  # replaced, nudged, exchanged, wrapped, shortened, copied, part, grafted, mixed, motion
    before: str = ""
    after: str = ""
    parent: int | None = None  # which parent it came from, when there are two


@dataclass(frozen=True)
class Birth:
    expression: Node
    parents: tuple[int, ...] = ()
    changes: tuple[Change, ...] = field(default=())


Guest = Node | Rule  # a pattern of images, or what a body or a mind does


@dataclass(frozen=True)
class Rules:
    """What a brood may contain."""

    photos: int = 0  # how many photos the images are made from, 0 to 2; every image uses one at least
    keep: frozenset[str] = frozenset()  # parts that stay as they are: form, light, colour
    genes: frozenset[str] | None = None  # the genes allowed; None for all
    boldness: float = 0.4  # from 0, stay close, to 1, surprise me
    pond: tuple[tuple["Guest", float], ...] = ()  # what a child may take in, and how often each is met: see pond.py
    share: float = 0.0  # of the children, how many take one in


SHAPES = ("island", "horizon")  # genes that draw one large shape
GROWING = tuple(g.name for g in GENES.values() if g.grows)
CENTRED = ("shell", "seeds", "spiral", "swirl")  # genes that wind around a centre
EFFECTS = tuple(g.name for g in GENES.values() if g.effect)
TEXTURES = ("noise", "ridged", "cells", "veins", "chevrons", "tents")  # genes that cover the whole image evenly

BY_HAND = frozenset(g.name for g in GENES.values() if not g.weight and not g.part and g.name not in PHOTOS)  # never by chance
COMPARISONS = tuple(g.name for g in GENES.values() if g.gives == TRUTH and TRUTH not in g.takes)

PATTERNS = frozenset((*SHAPES, *GROWING, *TEXTURES, *STRONG))

# How a photo is treated. Harley finds effects better than patterns merged with it (2026-12-24).
PHOTOGRAPHS = 0.8  # share of first images that are the photo with effects, and nothing else
GUIDED = 0.25  # among them, share where a pattern says where the effects apply
FURTHER = 0.3  # share of the changes to an image from a photo that are one more effect over the whole of it
UNLIT = 0.9  # the light that leaves a photo as bright as it is
DETAIL = {"sharpen": 1.0, "clarity": 1.2, "glow": 1.0}
TONES = {"exposure": 0.7, "contrast": 1.2, "saturate": 1.3, "warmth": 1.2, "fade": 0.7, "splittone": 1.0, "mono": 0.9, "duotone": 0.7, "huewheel": 0.4, "solarize": 0.3, "posterize": 0.3}
FLAT = {"mono", "duotone", "saturate"}
PRINT = {"vignette": 0.3, "grain": 0.15}
GUIDES = {"radius": 1.5, "y": 0.7, "noise": 1.0, "island": 0.5, "horizon": 0.4, "growth": 0.8, "diffusion": 0.7, "stripes": 0.7}


# ---- from chance


class _Grower:
    def __init__(self, rng: Random, rules: Rules):
        self.rng, self.rules = rng, rules
        self.bare = True  # whether a large shape may be grown on its own, without what makes it a subject

    def allowed(self, want: str, depth: int, scope: Scope) -> list[Gene]:
        found = []
        for g in GENES.values():
            if g.gives not in (want, ANY) or not fits(g, scope):
                continue
            if g.name in BY_HAND:
                continue
            if want == PICTURE and ANY in g.takes[1:]:
                continue  # a choice, or a name, is for what is drawn and not for a whole picture
            if self.rules.genes is not None and g.name not in self.rules.genes and g.name not in ("here", "form"):
                continue
            if g.name in PHOTOS[self.rules.photos :]:
                continue
            if g.name in SHAPES and not self.bare:
                continue
            if TRUTH in (want, *g.takes) and not any(self.can(c) for c in COMPARISONS):
                continue  # nothing could be compared
            if PICTURE in g.takes and not (self.rules.photos or self.can("draw") or any(map(self.can, GROWING))):
                continue  # no picture could be made for it
            if depth < 2 and (g.repeats is not None or g.name == "with"):
                continue  # no room for something worth making again, or naming
            if depth >= max((_floor(t, want, self.rules.photos > 0) for t in g.takes if isinstance(t, str)), default=-1) + 1:
                found.append(g)
        return found

    def grow(self, want: str, depth: int, scope: Scope = Scope(), constants: bool = True) -> Node:
        rng = self.rng
        genes = self.allowed(want, depth, scope)
        leaves = [g for g in genes if all(isinstance(t, Setting) for t in g.takes)]
        if want == COLOUR and (depth <= 0 or (constants and rng.random() < 0.2)):
            return colour(rng.choice(SHADES).rgb)
        if want == NUMBER and constants and rng.random() < 0.08:
            return number(rng.random())
        if leaves and (depth <= 0 or rng.random() < 0.18):
            genes = leaves
        if not genes:  # the genes allowed give nothing of this type
            return colour(rng.choice(SHADES).rgb) if want == COLOUR else number(round(rng.random(), 3))
        weights = [2.0 if g.part or g.name in PHOTOS else self.weight(g) for g in genes]
        return self.fill(rng.choices(genes, weights)[0], want, depth, scope)

    def weight(self, gene: Gene) -> float:
        """How likely a gene is. A photo calls for what photographers do rather than for patterns (Harley, 2026-12-24)."""
        if not self.rules.photos:
            return gene.weight
        return gene.weight * (12 if gene.effect else 0.3 if gene.name in PATTERNS or gene.gives == PLACE else 1)

    def fill(self, gene: Gene, want: str, depth: int, scope: Scope = Scope()) -> Node:
        kinds = [want if t == ANY else t for t in gene.takes]
        shades = iter(self.harmony(kinds.count(COLOUR))) if gene.harmony and COLOUR in kinds else None
        args: list[Node] = []
        for i, t in enumerate(kinds):
            if isinstance(t, Setting):
                args.append(self.setting(t))
                continue
            if t == COLOUR and gene.effect and not args and self.rules.photos and self.can("look"):
                # an effect is for the photo, not for a plain colour
                args.append(self.effect(depth - 1) if depth > 1 and self.rng.random() < 0.4 else self.seen())
                continue
            if t == COLOUR and shades and (depth < 3 or self.rng.random() < 0.85):
                args.append(colour(next(shades)))
            else:
                varied = any(a.value is None for a, s in zip(args, gene.takes) if s == NUMBER)
                args.append(self.inside(gene, i, t, depth - 1, scope, varied))
        node = Node(gene.name, tuple(args))
        return self.elsewhere(node) if gene.name in CENTRED else node

    def inside(self, gene: Gene, i: int, want: str, depth: int, scope: Scope, constants: bool) -> Node:
        """One argument of a gene. A move made again must go on from where it was, and what has a name must be used."""
        scope = within(scope, gene, want, i)
        needs = leads_on if i == gene.repeats else calls if gene.name == "with" and i == 0 else None
        for _ in range(TRIES if needs else 1):
            arg = self.grow(want, depth, scope, constants)
            if needs is None or needs(arg):
                break
        return arg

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

    # ---- photos

    def seen(self, which: str = "") -> Node:
        return Node("look", (Node(which or self.rng.choice(PHOTOS[: self.rules.photos])),))

    def one_of(self, shares: dict[str, float], but: Collection[str] = ()) -> str | None:
        names = [g for g in shares if self.can(g) and g not in but and (g not in GROWING or self.can("noise"))]
        return self.rng.choices(names, [shares[g] for g in names])[0] if names else None

    def effect(self, depth: int) -> Node:
        genes = [GENES[g] for g in EFFECTS if self.can(g)]
        return self.fill(self.rng.choice(genes), COLOUR, depth)

    def over(self, name: str, seen: Node) -> Node:
        """An effect over what is seen so far."""
        gene = GENES[name]
        shades = sorted(self.harmony(5), key=sum)
        while sum(shades[-1]) - sum(shades[0]) < 1.2:  # inks too much alike would hide the photo
            shades = sorted(self.harmony(5), key=sum)
        shades = iter((shades[0], shades[-1]))  # the dark one first: the other way round is a negative
        rest = (self.setting(t) if isinstance(t, Setting) else colour(next(shades)) for t in gene.takes[1:])
        return Node(name, (seen, *rest))

    def developed(self, seen: Node | None = None, most: int = 3) -> Node:
        """A photo as a photographer would finish it: its detail, then its tones and colours, then the print."""
        rng, used = self.rng, set()
        if seen is None:
            detail = self.one_of(DETAIL) if rng.random() < 0.5 else None
            photo = Node(rng.choice(PHOTOS[: self.rules.photos]))
            seen = Node(detail, (photo, *map(self.setting, GENES[detail].takes[1:]))) if detail else Node("look", (photo,))
        for _ in range(min(most, rng.choice((1, 2, 2, 3)))):
            if name := self.one_of(TONES, used):
                seen = self.over(name, seen)
                # two ways to give up the colours of the photo are one too many
                used |= FLAT if name in FLAT else {name}
        for name, share in PRINT.items():
            if rng.random() < share and self.can(name):
                seen = self.over(name, seen)
        return seen

    def guide(self) -> Node:
        """A pattern that says where an effect applies, without being seen itself."""
        rng = self.rng
        name = self.one_of(GUIDES)
        if name is None:
            return number(0.5)
        gene = GENES[name]
        if gene.grows:
            steer = Node("noise", (number(round(rng.uniform(0.6, 1.2), 3)), self.setting(GENES["noise"].takes[1])))
            return Node("tone", (Node(name, (steer, *map(self.setting, gene.takes[1:]))),))
        if name == "noise":  # broad clouds: fine ones would hide the photo
            return Node(name, (number(round(rng.uniform(0.6, 1.6), 3)), self.setting(gene.takes[1])))
        return self.elsewhere(Node(name, tuple(map(self.setting, gene.takes))))

    def photograph(self) -> Node:
        """The photo itself with effects: over all of it, or here and there."""
        rng = self.rng
        if self.rules.photos == 2:  # a double exposure
            where = rng.choice((self.guide(), self.guide(), number(0.5), Node("tone", (self.photo(rng.choice(PHOTOS)),))))
            col = self.developed(Node("dissolve", (self.seen(PHOTOS[0]), self.seen(PHOTOS[1]), where)))
        elif rng.random() < GUIDED and self.can("dissolve"):
            if rng.random() < 0.35 and self.can("focus"):
                col = self.developed(Node("focus", (Node("photo"), self.guide(), self.setting(GENES["focus"].takes[2]))))
            else:
                col = self.developed(most=1)
                more = self.one_of(TONES, {n.name for _, n in walk(col)})
                col = Node("dissolve", (col, self.over(more, col), self.guide())) if more else col
        else:
            col = self.developed()
        return image(Node("tone", (Node("photo"),)), number(UNLIT), col)

    # a first generation follows a few plans, because a tree of pure chance is rarely worth looking at
    def image(self) -> Node:
        rng, photo = self.rng, self.rules.photos > 0
        if photo and all(map(self.can, ("look", "tone", "dissolve", "contrast"))) and rng.random() < PHOTOGRAPHS:
            return self.photograph()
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
            grown = self.fill(gene, PICTURE, 3)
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
            light = self.grow(NUMBER, 2, Scope(parts=True), constants=False)

        plan = rng.random()
        guide = Node(rng.choice(("form", "form", "inner"))) if plan < 0.6 else self.grow(NUMBER, 2, Scope(parts=True), constants=False)
        if not self.can("palette") or plan > 0.93:
            return image(form, light, self.grow(COLOUR, 2, Scope(parts=True)))
        hue = rng.uniform(-math.pi, math.pi)
        col = Node("palette", (Node("form") if subject else guide, *map(colour, self.harmony(3, hue))))
        plan = rng.random()
        if photo and plan < 0.75 and self.can("look"):
            seen = Node("look", (self.photo(other),))
            seen = Node("at", (seen, self.grow(PLACE, 2, Scope(parts=True)))) if plan < 0.5 and self.can("at") else seen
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
    return {PICTURE: 0 if photo else 1, TRUTH: 1}.get(want if t == ANY else t, 0)


def _seen(root: Node) -> tuple[Node, ...]:
    """The parts that show. A form that neither the light nor the colours look at is never seen."""
    if root.name == "image" and not any(uses(part, g) for part in root.args[1:] for g in ("form", "inner")):
        return root.args[1:]
    return root.args


def _acceptable(n: Node, rules: Rules, idling: int = 0) -> bool:
    try:
        check(n)
    except ExpressionError:
        return False
    if idle(n) > idling:
        return False
    if rules.photos and not any(map(photos, _seen(n))):
        return False
    return sum(m.name in STRONG for _, m in walk(n)) <= MOST_STRONG


def _until(make: Callable[[], Birth], rules: Rules, seen: Collection[str] = (), parents: Sequence[Node] = ()) -> Birth | None:
    """What is made, once it is acceptable. Someone may have written what does nothing: only more of it is refused."""
    idling = max(map(idle, parents), default=0)
    for _ in range(TRIES):
        b = make()
        if _acceptable(b.expression, rules, idling) and write(b.expression) not in seen:
            return b
    return None


# ---- parts that live whole inside an image, see pond.py


def _whole(root: Node, rules: Rules) -> dict[Path, Node]:
    """Where the parts stand that came from the pond, or could have."""
    kinds = {outline(n) for n, _ in rules.pond if isinstance(n, Node)}
    return {p: n for p, n in walk(root) if outline(n) in kinds} if kinds else {}


def _around(path: Path, whole: Collection[Path]) -> Path | None:
    """The part from the pond that a place is inside of, if it is inside one."""
    return next((p for p in sorted(whole, key=len) if len(p) < len(path) and path[: len(p)] == p), None)


def _everywhere(root: Node, old: Node, new: Node) -> Node:
    if root == old:
        return new
    return Node(root.name, tuple(_everywhere(a, old, new) for a in root.args)) if root.args else root


# ---- from one parent, after Sims 1991


def _places(root: Node, rules: Rules) -> list[tuple[Path, str | Setting, Node]]:
    """Every position that may change, with what it must hold."""
    found = []
    seen = _seen(root)

    def visit(n: Node, path: Path) -> None:
        for i, (a, slot) in enumerate(zip(n.args, slots(n))):
            here = (*path, i)
            if root.name == "image" and len(path) == 0:
                if a.name not in rules.keep and a in seen:  # nobody would see the change
                    visit(a, here)
                continue
            found.append((here, slot, a))
            visit(a, here)

    visit(root, ())
    return found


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
    if root.name == "image" and rules.photos and "colour" not in rules.keep and rng.random() < FURTHER:
        before = root.args[2].args[0]
        if name := grower.one_of(TONES, {before.name}):
            after = grower.over(name, before)
            return put(root, (2, 0), after), Change("wrapped", write(before), write(after))
    path, slot, n = rng.choice(places)
    whole = _whole(root, rules)
    host = _around(path, whole)
    if host is not None:
        # what came from the pond only changes by its constants, and in all its places at once
        if n.value is None or (new := _nudge(n, slot, rng, rules.boldness)) == n:
            return None
        return _everywhere(root, whole[host], put(whole[host], path[len(host) :], new)), Change("nudged", write(n), write(new))
    if n.value is not None and (isinstance(slot, Setting) or rng.random() < 0.8):
        what, new = "nudged", _nudge(n, slot, rng, rules.boldness)
    elif isinstance(slot, Setting):
        return None
    else:
        scope, roll = scope_at(root, path), rng.random()
        same = [a for a, s in zip(n.args, slots(n)) if not isinstance(s, Setting) and type_of(a) == slot] if n.args else []
        if roll < 0.14 + 0.18 * rules.boldness:
            what, new = "replaced", grower.grow(slot, 2, scope)
        elif path in whole and roll < 0.86 and not 0.5 <= roll < 0.66:
            return None  # it is there whole, or not at all
        elif roll < 0.5 and n.args:
            alike = [g for g in GENES.values() if g.name != n.name and n.name in GENES and _alike(g, GENES[n.name]) and grower.can(g.name) and g.name not in BY_HAND]
            if not alike:
                return None
            gene = rng.choices(alike, [grower.weight(g) + 0.1 for g in alike])[0]
            args = tuple(grower.setting(t) if isinstance(t, Setting) and t != u else a for a, t, u in zip(n.args, gene.takes, GENES[n.name].takes))
            what, new = "exchanged", Node(gene.name, args)
        elif roll < 0.66:
            wrapping = [g for g in grower.allowed(slot, 2, scope) if slot in g.takes or g.gives == ANY]
            if not wrapping:
                return None
            shell = grower.fill(rng.choices(wrapping, [grower.weight(g) for g in wrapping])[0], slot, 2, scope)
            holes = [i for i, s in enumerate(slots(shell)) if s == slot]
            what, new = "wrapped", put(shell, (rng.choice(holes),), n)
        elif roll < 0.86 and same:
            what, new = "shortened", rng.choice(same)
        else:
            others = [m for p, s, m in places if s == slot and m != n and _around(p, whole) is None]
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

    return _until(attempt, rules, {write(root)}, (root,))


# ---- from two parents


def _mix(a: Node, b: Node, rng: Random, taken: list[tuple[Node, Node]], whole: Collection[Node] = ()) -> Node:
    """Sims' first mating: where the two agree, keep; where they differ, take either."""
    if a == b:
        return a
    if a.name == b.name and a.args and len(a.args) == len(b.args) and a not in whole and b not in whole:
        return Node(a.name, tuple(_mix(x, y, rng, taken, whole) for x, y in zip(a.args, b.args)))
    if rng.random() < 0.5 and type_of(a) == type_of(b):
        taken.append((a, b))
        return b
    return a


def mate(a: Node, b: Node, rng: Random, rules: Rules = Rules()) -> Birth | None:
    """A child of two parents. Parts that are kept come from the first."""
    own, other = _whole(a, rules), _whole(b, rules)

    def attempt() -> Birth:
        roll = rng.random()
        both = a.name == b.name == "image"
        free = [i for i, part in enumerate(PARTS) if part not in rules.keep]
        if both and roll < 0.4 and free:
            i = rng.choice(free)
            return Birth(put(a, (i,), b.args[i]), (0, 1), (Change("part", write(a.args[i]), write(b.args[i]), 1),))
        if roll < 0.6 and (not both or not rules.keep) and a.name == b.name:
            taken: list[tuple[Node, Node]] = []
            child = _mix(a, b, rng, taken, {*own.values(), *other.values()})
            return Birth(child, (0, 1), tuple(Change("mixed", write(x), write(y), 1) for x, y in taken))
        places = [(p, s, n) for p, s, n in _places(a, rules) if not isinstance(s, Setting) and _around(p, own) is None]
        if not places:
            return Birth(a)
        path, slot, old = rng.choice(places)
        gifts = [n for p, s, n in _places(b, Rules()) if s == slot and n != old and _around(p, other) is None]
        if not gifts:
            return Birth(a)
        gift = rng.choice(gifts)
        return Birth(put(a, path, gift), (0, 1), (Change("grafted", write(old), write(gift), 1),))

    return _until(attempt, rules, {write(a), write(b)}, (a, b))


# ---- from the pond

BESIDE = ("max", "add", "blend")  # how a part from the pond may live beside what was there


def settle(root: Node, guest: Guest, rng: Random, rules: Rules = Rules()) -> Birth | None:
    """An image that has taken in something from the pond: a pattern in the place of one of its own, or beside it; a body
    shape, which reshapes one of its own; or a behaviour, which chooses among them."""
    kept = _whole(root, rules)
    places = [(p, n) for p, s, n in _places(root, rules) if s == NUMBER and n.value is None and _around(p, kept) is None and n != guest]
    if not places:
        return None
    # the form shows it best, and the nearer to its root the more of it is seen
    weights = [(3 if p[0] == 0 else 1) / len(p) ** 2 for p, _ in places]

    ways = [w for w in BESIDE if rules.genes is None or w in rules.genes and (w != "blend" or {"gate", "radius"} <= rules.genes)]
    if isinstance(guest, Rule):
        # what only makes sense in the light and the colours can't be seen in the form
        others = [n for p, n in places if p[0] == 0 and textured(n)]

    def attempt() -> Birth:
        path, old = rng.choices(places, weights)[0]
        if isinstance(guest, Rule):
            return Birth(put(root, path, guest.into(old, others, rng)), (0,), (Change("settled", write(old), write(guest.node)),))
        how = rng.choice(ways) if ways and rng.random() < 0.55 else None
        if how == "blend":
            new = Node("blend", (old, guest, Node("gate", (Node("radius"), number(round(rng.uniform(0.35, 0.7), 3))))))
        else:
            new = Node(how, (old, guest)) if how else guest
        return Birth(put(root, path, new), (0,), (Change("settled", write(old), write(guest)),))

    return _until(attempt, rules, {write(root)}, (root,))


def _meet(b: Birth, rng: Random, rules: Rules) -> Birth:
    """A child on its way past the pond, where now and then it takes something in."""
    if not rules.pond or not rules.share or rng.random() >= rules.share:
        return b
    fit = [(n, w) for n, w in rules.pond if rules.genes is None or _words(n) <= rules.genes]
    if not fit:
        return b
    guest = rng.choices([n for n, _ in fit], [w for _, w in fit])[0]
    met = None if hosts(b.expression, guest) else settle(b.expression, guest, rng, rules)
    return Birth(met.expression, b.parents, b.changes + met.changes) if met else b


def _words(guest: Guest) -> frozenset[str]:
    return guest.words if isinstance(guest, Rule) else frozenset(m.name for _, m in walk(guest)) - {"", "here"}


def hosts(root: Node, guest: Guest) -> bool:
    """Whether an image has a part of this kind already."""
    if isinstance(guest, Rule):
        return guest.lives_in(root)
    kind = outline(guest)
    return any(outline(n) == kind for _, n in walk(root))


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
        b = _meet(b, rng, rules)
        seen.add(write(b.expression))
        brood.append(b)
    return brood


def breed(parents: Sequence[Node], count: int, rng: Random, rules: Rules = Rules()) -> list[Birth]:
    """Children of the chosen images. `parents` in each birth are positions in the list given here. The children are
    still: how they move is another matter, in motion.py."""
    parents = [still(p) for p in parents]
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
        if b is None:
            continue
        b = _meet(b, rng, rules)
        if write(b.expression) in seen:
            continue
        seen.add(write(b.expression))
        brood.append(Birth(b.expression, who, b.changes))
    return brood
