# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
from collections import Counter
from random import Random

import pytest

from imogene_genome import CHARACTERS, GENES, Rules, breed, check, first, mate, mutate, photos, read, write
from imogene_genome.breeding import EFFECTS, GROWING, SHAPES, UNLIT, textured
from imogene_genome.language import PHOTOS, idle, uses, walk

MANY = 1500


def _photograph(n):
    """Whether an image is a photo with effects, and nothing else."""
    return n.args[1].args[0].value == (UNLIT,)


def _sound(n):
    check(n)
    assert read(write(n)) == n


@pytest.mark.parametrize("photo", [0, 1, 2])
def test_chance_is_always_valid(photo):
    brood = first(MANY, Random(1), Rules(photos=photo))
    for b in brood:
        _sound(b.expression)
        assert photos(b.expression) == photo
    assert len({write(b.expression) for b in brood}) == MANY


def test_every_gene_turns_up():
    seen = Counter(n.name for n, photos in ((3000, 0), (4000, 1), (200, 2)) for b in first(n, Random(2), Rules(photos=photos)) for _, n in walk(b.expression))
    # what weighs nothing is only ever written by hand: most of what chance makes of it is flat
    assert [g for g in GENES if not seen[g]] == ["escape"]


@pytest.mark.parametrize("photo", [0, 1, 2])
@pytest.mark.parametrize("shape", SHAPES)
def test_a_large_shape_is_never_a_flat_cut_out(shape, photo):
    images = [b.expression for b in first(MANY, Random(10), Rules(photos=photo)) if uses(b.expression, shape) and not _photograph(b.expression)]
    assert len(images) > (5 if photo else 20)
    for form, light, _ in (e.args for e in images):
        around, inside, where = form.args[0].args
        assert where.name == shape and not uses(inside, shape)
        assert textured(inside), write(inside)
        assert uses(light, "relief")


@pytest.mark.parametrize("photo", [0, 1, 2])
@pytest.mark.parametrize("boldness", [0, 0.5, 1])
def test_descendants_stay_valid_for_many_generations(photo, boldness):
    rng, rules = Random(3), Rules(photos=photo, boldness=boldness)
    pool = [b.expression for b in first(12, rng, rules)]
    for _ in range(40):
        brood = breed(rng.sample(pool, 3), 12, rng, rules)
        assert len(brood) == 12
        for b in brood:
            _sound(b.expression)
            assert b.changes and b.parents
            assert not photo or photos(b.expression)
        pool = [b.expression for b in brood]


def test_chance_and_breeding_never_repeat_or_name_for_nothing():
    rng, rules = Random(21), Rules(boldness=0.7)
    pool = [b.expression for b in first(300, rng)]
    share = {g: sum(uses(n, g) for n in pool) / len(pool) for g in ("if", "repeat", "echoes", "with")}
    assert all(0.01 < s < 0.2 for s in share.values()), share
    for _ in range(12):
        assert not any(map(idle, pool))
        pool = [b.expression for b in breed(rng.sample(pool, 40), 60, rng, rules)]


def test_what_someone_wrote_for_nothing_still_breeds():
    written = read("(image (form (at (noise 1 2) (repeat here 3))) (light 0.8) (colour teal))")
    assert len(breed([written], 24, Random(22))) == 24


def test_expressions_do_not_swell():
    rng = Random(4)
    pool = [b.expression for b in first(60, rng)]
    size = lambda ns: sum(len(list(walk(n))) for n in ns) / len(ns)
    start = size(pool)
    for _ in range(60):
        pool = [b.expression for b in breed(rng.sample(pool, 20), 60, rng)]
    assert size(pool) < 2.5 * start


@pytest.mark.parametrize("part", ["form", "light", "colour"])
def test_a_kept_part_does_not_change(part):
    rng = Random(5)
    parents = [b.expression for b in first(2, rng)]
    i = ["form", "light", "colour"].index(part)
    for b in breed(parents, 200, rng, Rules(keep=frozenset({part}))):
        assert b.expression.args[i] == parents[b.parents[0]].args[i]


def test_the_same_seed_breeds_the_same_brood():
    def run():
        rng = Random(6)
        return breed([b.expression for b in first(4, rng)], 30, rng)

    assert run() == run()


@pytest.mark.parametrize("seed", range(12))
@pytest.mark.parametrize("photo", [0, 1, 2])
def test_only_allowed_genes_are_used(seed, photo):
    # any selection a person might make, not one chosen by hand
    rng = Random(seed)
    allowed = frozenset(g for g in GENES if rng.random() < 0.5) | {"noise", "add", "warp"} | ({"tone", *PHOTOS[:photo]} if photo else set())
    rules = Rules(genes=allowed, photos=photo)
    pool = [b.expression for b in first(40, rng, rules)]
    pool += [b.expression for b in breed(pool, 80, rng, rules)]
    used = {n.name for e in pool for _, n in walk(e)} & set(GENES)
    assert used <= allowed | {"here", "form", "inner"}


def test_a_change_says_what_happened():
    rng = Random(8)
    a, b = (x.expression for x in first(2, rng))
    for _ in range(100):
        for birth in (mutate(a, rng), mate(a, b, rng)):
            text = write(birth.expression)
            assert text != write(a)
            assert birth.changes[-1].after in text or len(birth.changes) > 1


def test_free_expressions_breed_too():
    rng = Random(9)
    a = read("(free (add here (palette (noise 2 3) red coral linen)))")
    b = read("(free (at (grey (cells 3 4)) (swirl here 0.4)))")
    for birth in breed([a, b], 100, rng):
        _sound(birth.expression)
        assert birth.expression.name == "free"


@pytest.mark.parametrize("name", CHARACTERS)
def test_every_character_gives_a_varied_brood(name):
    genes = CHARACTERS[name]
    assert genes is None or genes <= set(GENES)
    brood = first(200, Random(11), Rules(genes=genes))
    assert len({write(b.expression) for b in brood}) == 200


def test_spirals_differ_in_arms_direction_and_centre():
    """Harley, 2026-12-22: they all turned the same way, from the middle, one to an image."""
    images = [b.expression for b in first(3000, Random(5))]
    shells = [n for i in images for _, n in walk(i) if n.name == "shell"]
    arms = {n.args[2].value[0] for n in shells}
    assert min(arms) < 0 < max(arms) and len(arms) >= 10
    winding = [i for i in images if any(uses(i, g) for g in ("shell", "spiral", "swirl"))]
    moved = sum(uses(i, "shift") for i in winding) / len(winding)
    many = sum(uses(i, "scatter") for i in winding) / len(winding)
    left = sum(not uses(i, "shift") and not uses(i, "scatter") for i in winding) / len(winding)
    assert moved > 0.25 and many > 0.15 and left > 0.05


def test_first_images_grow_patterns_of_every_kind():
    images = [b.expression for b in first(400, Random(8))]
    grown = {g: sum(uses(i, g) for i in images) for g in GROWING}
    assert set(GROWING) == {"growth", "diffusion", "stripes", "reef"}
    assert all(n >= 10 for n in grown.values()), grown


def test_a_photo_is_painted_drawn_and_grown():
    images = [b.expression for b in first(MANY, Random(12), Rules(photos=1))]
    for gene in ("strokes", "engraving"):
        assert sum(uses(i, gene) for i in images) > MANY * 0.02, gene
    # whatever grows from a photo in the form follows it
    steered = [n for i in images for _, n in walk(i) if n.name in ("growth", "diffusion", "stripes") and uses(n.args[0], "photo")]
    assert len(steered) > MANY * 0.02


def test_the_patterns_of_shells_seeds_and_coats_have_their_share():
    images = [b.expression for b in first(MANY, Random(14))]
    for gene in ("seeds", "chevrons", "tents", "stripes"):
        assert MANY * 0.02 < sum(uses(i, gene) for i in images) < MANY * 0.12, gene


def test_stripes_flow_around_a_photo_and_not_around_its_grain():
    images = [b.expression for b in first(MANY, Random(15), Rules(photos=1))]
    ways = [n.args[0] for i in images for _, n in walk(i.args[0]) if n.name == "stripes" and uses(n.args[0], "photo")]
    softened = [w for w in ways if w.name == "tone" and w.args[0].name == "blur"]
    assert len(softened) > MANY * 0.003


@pytest.mark.parametrize("photo", [1, 2])
def test_most_images_from_a_photo_are_the_photo_with_effects(photo):
    """Harley, 2026-12-24: merging patterns with a photo is not the best; the usual effects come first."""
    images = [b.expression for b in first(MANY, Random(16), Rules(photos=photo))]
    plain = [i for i in images if _photograph(i)]
    assert len(plain) > MANY * 0.7
    assert all(any(uses(i, e) for e in (*EFFECTS, "huewheel")) for i in plain)
    # those that soften need one photo of their own, which a double exposure is not
    assert not [e for e in EFFECTS if not (photo == 2 and GENES[e].softens) and sum(uses(i, e) for i in plain) < 5]
    # what is printed in two inks never comes out as a negative
    inks = [n.args[1:3] for i in plain for _, n in walk(i) if n.name in ("duotone", "splittone")]
    assert all(sum(light.value) - sum(dark.value) > 1 for dark, light in inks)


def test_without_a_photo_effects_are_rare():
    images = [b.expression for b in first(MANY, Random(17))]
    assert sum(any(uses(i, e) for e in EFFECTS) for i in images) < MANY * 0.15


def test_children_of_a_photo_change_where_it_shows():
    rng, rules = Random(18), Rules(photos=1)
    parents = [b.expression for b in first(60, rng, rules) if _photograph(b.expression)]
    for p in parents:
        for _ in range(10):
            child = mutate(p, rng, rules).expression
            _sound(child)
            looked = any(uses(part, g) for part in child.args[1:] for g in ("form", "inner"))
            assert looked or (child.args[1:] != p.args[1:] and any(photos(part) for part in child.args[1:]))


def test_two_photos_are_both_there_from_the_start_and_descendants_keep_one():
    rng, rules = Random(13), Rules(photos=2)
    brood = [b.expression for b in first(200, rng, rules)]
    assert all(uses(i, "photo") and uses(i, "photo2") for i in brood)
    for b in breed(brood[:6], 60, rng, rules):
        assert photos(b.expression)
    # with one photo only, the second never comes in
    assert not any(uses(b.expression, "photo2") for b in first(200, rng, Rules(photos=1)))
