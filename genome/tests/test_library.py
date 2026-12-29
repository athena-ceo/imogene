# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""The library shows every gene, a reading says where things are, and what is offered always works."""

from random import Random

import pytest

from imogene_genome import FAMILIES, GENES, LIMITS, SAMPLES, ExpressionError, Rules, breed, check, measure, offers, parse, read, shown, write
from imogene_genome.catalogue import Setting
from imogene_genome.language import get, slots, walk
from imogene_genome.catalogue import UNSHOWN

BROOD = [b.expression for photos in (0, 1) for b in breed([], 12, Random(5), Rules(photos=photos))]


def test_every_gene_is_shown_once_or_said_not_to_be():
    names = [g for family in FAMILIES.values() for g in family]
    assert len(names) == len(set(names)) and set(names) | UNSHOWN == set(GENES) and not set(names) & UNSHOWN


@pytest.mark.parametrize("gene", SAMPLES)
def test_a_sample_holds_its_gene(gene):
    assert get(SAMPLES[gene], shown(gene, SAMPLES[gene])).name == gene


def test_every_setting_but_a_seed_has_a_name():
    for g in GENES.values():
        names = [t.name for t in g.takes if isinstance(t, Setting) and not t.seed]
        assert all(names) and len(names) == len(set(names))
        assert sum(t.seed for t in g.takes if isinstance(t, Setting)) <= 1


@pytest.mark.parametrize("n", BROOD, ids=str)
def test_a_reading_says_where_each_part_is(n):
    text = write(n).replace(" (", "\n   (")  # laid out in some other way
    reading = parse(text)
    assert reading.node == n and reading.places.keys() == {p for p, _ in walk(n)}
    for path, (start, end) in reading.places.items():
        assert " ".join(text[start:end].split()) == write(get(n, path))


IMAGE = "(image (form {}) (light 0.8) (colour {}))"


@pytest.mark.parametrize(
    "text, code, at, nearest",
    [
        (IMAGE.format("(noize 1 2)", "teal"), "no_function", "noize", "noise"),
        (IMAGE.format("(add x radios)", "teal"), "no_function", "radios", "radius"),
        (IMAGE.format("x", "midnigthblue"), "no_function", "midnigthblue", "midnightblue"),
        (IMAGE.format("x", "zzzzzz"), "no_function", "zzzzzz", None),
        ("(image (from x) (light 1) (colour teal))", "no_function", "from", "form"),
        ("(imag (form x) (light 1) (colour teal))", "bad_start", "imag", "image"),
        (IMAGE.format("(noise 9 2)", "teal"), "range", "9", None),
        (IMAGE.format("(petals here 4)", "teal"), "wrong_type", "(petals here 4)", None),
        (IMAGE.format("(add x)", "teal"), "arguments", "add", None),
        (IMAGE.format("(noise x 2)", "teal"), "plain_number", "x", None),
        (IMAGE.format("x", "#(1 2)"), "bad_colour", "#(", None),
        (IMAGE.format("(add x y", "teal"), "unclosed_name", "image", None),
        (IMAGE.format("x", "teal") + " y", "after_end", " y", None),
        (IMAGE.format("()", "teal"), "no_name", "(", None),
    ],
)
def test_a_mistake_is_shown_where_it_is(text, code, at, nearest):
    with pytest.raises(ExpressionError) as wrong:
        parse(text)
    e = wrong.value
    assert (e.code, text[slice(*e.at)].strip(), e.nearest) == (code, at.strip(), nearest)


@pytest.mark.parametrize("around", [False, True])
@pytest.mark.parametrize("n", [*BROOD[::4], *SAMPLES.values()], ids=str)
def test_what_is_offered_always_works_and_keeps_the_rest(n, around):
    for path, part in walk(n):
        mother = get(n, path[:-1])
        if not path or len(path) == 1 and n.name == "image" or isinstance(slots(mother)[path[-1]], Setting):
            continue
        found = list(offers(n, path, around))
        assert len({g for g, _ in found}) == len(found)
        for gene, new in found:
            assert get(new, path).name == gene
            assert read(write(new)) == new
            if around:
                assert part in get(new, path).args


def test_nothing_is_offered_past_the_limits():
    full = read(IMAGE.format("(tone (growth x 1 1))", "teal"))
    assert LIMITS["growth"] == measure(full)["growth"] == 1
    assert "reef" not in dict(offers(full, (0, 0), True)) and "reef" in dict(offers(full, (0, 0, 0), False))
