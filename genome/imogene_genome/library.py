# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""The gene library, family by family, each gene with an image that shows it; and what fits at a place in an expression."""

from collections.abc import Iterator

from .catalogue import ANY, COLOUR, COLOURS, GENES, NUMBER, PICTURE, PLACE, TRUTH, TYPES, Gene, Setting
from .language import ExpressionError, Node, Path, check, colour, get, idle, number, put, read, slots, type_of, walk


def _relief(form: str, colours: str) -> str:
    return f"(image (form {form}) (light (relief form 0.5 2)) (colour (palette form {colours})))"


def _flat(form: str, colours: str = "midnightblue coral antiquewhite") -> str:
    return f"(image (form {form}) (light 0.9) (colour (palette form {colours})))"


def _photo(seen: str) -> str:
    return f"(image (form (tone photo)) (light 0.9) (colour {seen}))"


def _bent(place: str) -> str:
    return _photo(f"(at (look photo) {place})")


_SEA, _MOSS = "midnightblue teal aquamarine", "midnightblue seagreen peachpuff"
FAMILIES: dict[str, dict[str, str]] = {
    "living": {
        "growth": _relief("(tone (growth (noise 1.2 7) 5 12))", "maroon coral antiquewhite"),
        "diffusion": _flat("(tone (diffusion (noise 0.9 5) 0.1 6 21))", "saddlebrown sandybrown oldlace"),
        "stripes": _flat("(tone (stripes (noise 0.9 5) 0 6 8))", "black slategray ivory"),
        "reef": _relief("(tone (reef (noise 1.2 9) 4 5 17))", "midnightblue coral mistyrose"),
        "shell": _relief("(shell 2.6 26 3)", "saddlebrown sandybrown seashell"),
        "seeds": _relief("(seeds 13 137.508 0.8)", "saddlebrown goldenrod cornsilk"),
        "chevrons": _flat("(chevrons 3 1.3 14)", "sienna burlywood ivory"),
        "tents": _flat("(tents 2 9)", "saddlebrown peru ivory"),
    },
    "land": {
        "noise": _relief("(noise 1.6 12)", _MOSS),
        "ridged": _relief("(ridged 1.4 12)", "darkslategray slategray mintcream"),
        "cells": _relief("(cells 3.4 6)", _SEA),
        "veins": _relief("(veins 3 6)", "darkgreen olivedrab palegoldenrod"),
        "island": _relief("(island 0.7 18)", "midnightblue steelblue wheat"),
        "horizon": _relief("(horizon 0 24)", "darkslateblue salmon moccasin"),
        "julia": _flat("(julia -0.4 0.6)", "midnightblue mediumvioletred lemonchiffon"),
    },
    "space": {
        "swirl": _bent("(swirl here 0.8)"),
        "ripple": _bent("(ripple here 0.7)"),
        "petals": _bent("(petals here 6)"),
        "invert": _bent("(invert here)"),
        "warp": _bent("(warp here (noise 1.4 5) (noise 1.4 8))"),
        "turn": _bent("(turn here 0.6)"),
        "zoom": _bent("(zoom here 1.8)"),
        "tile": _bent("(tile here 2)"),
        "shift": _bent("(shift here 0.4 0.2)"),
        "scatter": _bent("(scatter here 1.6 5)"),
        "spiral": _bent("(spiral here 1)"),
        "square": _bent("(square here)"),
        "at": _flat("(at (cells 3 6) (swirl here 0.9))", _SEA),
    },
    "measures": {"x": _flat("x"), "y": _flat("y"), "radius": _flat("radius"), "angle": _flat("angle")},
    "mixing": {
        "add": _relief("(add (noise 1.4 5) (shell 2.6 20 2))", _MOSS),
        "sub": _relief("(sub (cells 3 6) radius)", _MOSS),
        "mul": _relief("(mul (noise 1.4 5) (cells 4 3))", _MOSS),
        "min": _relief("(min (cells 3 6) (island 0.7 18))", _MOSS),
        "max": _relief("(max (veins 3 6) (noise 1 4))", _MOSS),
        "blend": _relief("(blend (cells 5 2) (shell 2.6 26 3) x)", _MOSS),
        "sin": _flat("(sin (noise 1.2 4))"),
        "bands": _flat("(bands (noise 1.2 4) 5)"),
        "ridge": _flat("(ridge (noise 1.2 4))"),
        "gate": _flat("(gate (noise 1.6 4) y)"),
        "power": _flat("(power (noise 1.6 4) 2)"),
    },
    "choices": {
        "if": "(image (form (if (passes (noise 0.9 8) 0.5 0.12) (veins 4 6) (seeds 12 137.508 0.6))) (light (relief form 0.5 2)) (colour (palette form midnightblue teal aquamarine)))",
        ">": _flat("(if (> (noise 1.6 4) y) (cells 5 6) 0.1)"),
        "passes": _flat("(if (passes (noise 1.6 4) y 0.4) (cells 5 6) 0.1)"),
        "and": _flat("(if (and (> (noise 1.6 4) 0.5) (> x 0.4)) (cells 5 6) 0.1)"),
        "or": _flat("(if (or (> (noise 1.6 4) 0.6) (> x 0.7)) (cells 5 6) 0.1)"),
        "not": _flat("(if (not (> 0.45 radius)) (cells 5 6) 0.1)"),
    },
    "again": {
        "repeat": _relief("(at (noise 1.3 7) (repeat (warp here (noise 1.2 3) (noise 1.2 5)) 3))", _SEA),
        "echoes": _relief("(echoes (cells 1.6 6) (zoom (turn here 0.5) 1.9) 4 0.6)", _MOSS),
        "start": _flat("(at (escape (warp (square here) (at x start) (at y start)) 20) (shift (zoom here 1.9) 0.6 0))", "midnightblue teal lightyellow"),
        "escape": _flat("(escape (shift (square here) 0.39 -0.6) 20)", "midnightblue mediumvioletred lemonchiffon"),
        "with": _relief("(with (add it (at it (zoom here 2.5))) (cells 2 6))", _SEA),
        "it": _relief("(with (max it (at it (turn here 1.6))) (ridged 1.3 12))", _MOSS),
    },
    "light": {
        "relief": "(image (form (add (noise 1.4 5) (cells 3 2))) (light (relief form 0.8 2)) (colour rosybrown))",
        "ink": "(image (form (noise 1.3 8)) (light (ink form 7)) (colour (palette form wheat antiquewhite ivory)))",
    },
    "colour": {
        "palette": _relief("(noise 1.3 8)", "indigo coral khaki"),
        "dissolve": "(image (form (noise 1.3 8)) (light 0.9) (colour (dissolve teal lightsalmon form)))",
        "shade": "(image (form (cells 3 8)) (light 0.9) (colour (shade coral form)))",
        "huewheel": _photo("(huewheel (look photo) 0.35)"),
    },
    "photographic": {
        "exposure": _photo("(exposure (look photo) 0.6)"),
        "contrast": _photo("(contrast (look photo) 1.8)"),
        "saturate": _photo("(saturate (look photo) 1.9)"),
        "warmth": _photo("(warmth (look photo) -0.7)"),
        "fade": _photo("(fade (look photo) 0.9)"),
        "mono": _photo("(mono (look photo) 0.6)"),
        "splittone": _photo("(splittone (look photo) midnightblue moccasin 0.8)"),
        "duotone": _photo("(duotone (look photo) midnightblue peachpuff)"),
        "solarize": _photo("(solarize (look photo) 0.55)"),
        "posterize": _photo("(posterize (look photo) 4)"),
        "vignette": _photo("(vignette (look photo) 0.9)"),
        "grain": _photo("(grain (look photo) 0.3 5)"),
        "sharpen": _photo("(sharpen photo 0.008 2.4)"),
        "clarity": _photo("(clarity photo 0.08 1.3)"),
        "glow": _photo("(glow photo 0.05 0.9)"),
        "focus": _photo("(focus photo (sub 1 radius) 0.06)"),
    },
    "pictures": {
        "strokes": _photo("(look (strokes photo 0.045 7))"),
        "engraving": _photo("(look (engraving photo 0.04 7))"),
        "edges": _photo("(look (edges photo))"),
        "blur": _photo("(look (blur photo 0.05))"),
        "photo": _photo("(look photo)"),
    },
}


def shown(gene: str, root: Node) -> Path:
    """Where a gene is in the image that shows it."""
    return next(path for path, n in walk(root) if n.name == gene and len(path) > 1)


SAMPLES: dict[str, Node] = {gene: read(formula) for family in FAMILIES.values() for gene, formula in family.items()}
_SPARE = {NUMBER: Node("noise", (number(1.4), number(7))), PLACE: Node("here"), COLOUR: colour(COLOURS["coral"]), PICTURE: Node("photo"), TRUTH: Node(">", (Node("x"), number(0.5)))}


def _ready(gene: Gene, was: Node, around: bool) -> Node:
    """A gene ready to use where `was` stands: around it, or instead of it with what it held. The rest is as in the
    image that shows the gene."""
    wanted = type_of(was)
    held = [was] if around else [a for a, s in zip(was.args, slots(was)) if not isinstance(s, Setting)]
    sample = SAMPLES.get(gene.name)
    model = get(sample, shown(gene.name, sample)).args if sample else ()
    args: list[Node] = []
    for i, slot in enumerate(gene.takes):
        if isinstance(slot, Setting):
            args.append(model[i] if model else number((slot.min + slot.max) / 2))
            continue
        kind = wanted if slot == ANY else slot
        # what stood there is what gets a name, and the model says what to do with it
        naming = gene.name == "with" and i == 0 and kind == NUMBER
        mine = None if naming else next((a for a in held if type_of(a) == kind), None)
        if mine is not None:
            held.remove(mine)
            args.append(mine)
        else:
            like = model[i] if model else None
            args.append(like if like and type_of(like) == kind and like.name != "form" else _SPARE[kind])
    return Node(gene.name, tuple(args))


def offers(root: Node, path: Path, around: bool) -> Iterator[tuple[str, Node]]:
    """Every gene that fits at a place, as the whole expression it would give: only those within the rules and limits."""
    was = get(root, path)
    wanted = type_of(was)
    if wanted not in TYPES:
        return  # a motion has its own words
    order = [*SAMPLES, *(g for g in GENES if g not in SAMPLES)]
    for gene in map(GENES.__getitem__, order):
        if gene.name == was.name or gene.gives not in (wanted, ANY):
            continue
        if not any(t in (wanted, ANY) for t in gene.takes) if around else gene.gives == ANY:
            continue
        new = put(root, path, _ready(gene, was, around))
        try:
            check(new)
        except ExpressionError:
            continue
        if idle(new) > idle(root):
            continue
        yield gene.name, new
