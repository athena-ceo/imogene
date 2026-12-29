# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""Parts that live on in other images: which ones get into the pond, how an image takes one in, and that they stay whole."""

from random import Random

import pytest

from imogene_genome import Rules, breed, check, first, hosts, mate, mutate, read, settle, write
from imogene_genome.language import outline, walk
from imogene_genome.pond import APART, POPULAR, earlier, finds, kinds, lives_alone, look, part, shades, size

SILK = part("(at (noise 1.3 7) (repeat (warp here (noise 1.2 3) (noise 1.2 5)) 3))")
LACE = part("(add (cells 2 6) (veins 3 4))")


def image(form: str, colours: str = "maroon coral antiquewhite") -> str:
    return write(read(f"(image (form {form}) (light 0.9) (colour (palette form {colours})))"))


def test_kinds_differ_by_more_than_constants():
    assert outline(part("(shell 2.6 24 3)")) == outline(part("(shell 1.9 9 -2)")) != outline(part("(seeds 9 137 0.2)"))
    assert outline(read("(free (dissolve teal coral 0.5))")) == "(free (dissolve # # 0))"


@pytest.mark.parametrize("colour", ["(grey form)", "(grey (tone photo))", "(grey x)", "(grey 0.4)", "teal", "(grey (add (noise 1 2) form))", "(look (draw teal))"])
def test_what_needs_its_image_or_draws_nothing_stays_there(colour):
    n = read(f"(image (form (noise 1 2)) (light 0.9) (colour {colour}))").args[2].args[0]
    assert not lives_alone(n.args[0] if n.name == "grey" else n)


def test_a_part_alone_is_an_image():
    for n in (SILK, LACE):
        assert lives_alone(n)
        check(look(n))


def test_colours_come_from_the_image_unless_they_would_not_show_the_part():
    assert len(shades(read(image("(noise 1 2)")))) == 3
    assert shades(read(image("(noise 1 2)", "black black black"))) == shades(read(image("(noise 1 2)", "teal teal teal")))


def test_popular_parts_come_first_and_whole():
    silk, lace = write(SILK), write(LACE)
    chosen = [(image(silk), "a"), (image(f"(max {silk} (seeds 9 137 0.2))"), "a"), (image(f"(ridge {silk})"), "b"), (image(lace), "c")]
    found = finds(chosen)
    assert found[0].popular and len(found[0].images) == POPULAR and len(found[0].evolutions) == APART
    assert write(found[0].part) == silk
    # the move inside it is met as often, and is only a piece of it
    assert all(f.images != found[0].images for f in found[1:])
    assert any(write(f.part) == lace and not f.popular for f in found)
    assert not any(SILK in [n for _, n in walk(f.part)] for f in found[1:])
    assert not any(f.popular for f in finds(chosen[:2]))
    assert outline(SILK) not in {outline(f.part) for f in finds(chosen, {outline(SILK)})}


def test_parts_from_chance_images_can_all_live_alone():
    chosen = [(write(b.expression), i // 4) for i, b in enumerate(first(60, Random(3)))]
    found = finds(chosen)
    assert len(found) > 20
    for f in found:
        assert lives_alone(f.part) and outline(f.part) in kinds(chosen[f.source][0])


def test_an_image_takes_a_part_in_and_shows_it():
    rng = Random(4)
    for b in first(40, Random(8)):
        if (met := settle(b.expression, SILK, rng)) is None:
            continue
        check(met.expression)
        assert hosts(met.expression, SILK) and [c.what for c in met.changes] == ["settled"]
        assert met.changes[0].after == write(SILK)


def test_parts_that_are_kept_take_nothing_in():
    root = read(image("(noise 1 2)"))
    for seed in range(20):
        if met := settle(root, SILK, Random(seed), Rules(keep=frozenset({"form"}))):
            assert met.expression.args[0] == root.args[0]


def test_a_brood_meets_the_pond_as_often_as_it_is_let():
    parents = [b.expression for b in first(3, Random(1))]
    few, many = (sum(hosts(b.expression, SILK) for b in breed(parents, 60, Random(5), Rules(pond=((SILK, 1.0),), share=s))) for s in (0.15, 0.6))
    assert 0 < few < many < 60
    assert 0 < sum(hosts(b.expression, SILK) for b in first(40, Random(5), Rules(pond=((SILK, 1.0),), share=0.3))) < 40


def test_without_a_pond_nothing_changes():
    parents = [b.expression for b in first(3, Random(1))]
    assert breed(parents, 30, Random(2)) == breed(parents, 30, Random(2), Rules(share=0.5)) == breed(parents, 30, Random(2), Rules(pond=((SILK, 1.0),)))


def test_what_came_from_the_pond_stays_whole_and_changes_in_all_its_places():
    silk, kind = write(SILK), outline(SILK)
    root = read(image(f"(max {silk} (at {silk} (petals here 6)))"))
    other = read(image("(add (cells 3 4) (at (noise 2 8) (swirl here (noise 1 3))))"))
    rules, rng = Rules(pond=((SILK, 1.0),), boldness=0.8), Random(6)
    changed = 0
    for _ in range(300):
        for b in (mutate(root, rng, rules), mate(root, other, rng, rules), mate(other, root, rng, rules)):
            if b is None:
                continue
            found = [write(n) for _, n in walk(b.expression) if outline(n) == kind]
            assert len(set(found)) <= 1  # one lineage in each image
            changed += bool(found) and found[0] != silk
            # its insides are met nowhere else: nothing took a piece of it
            inside = sum(outline(n) == "(warp here (noise 0 0) (noise 0 0))" for _, n in walk(b.expression))
            assert inside == len(found)
    assert changed > 20


def test_size_counts_genes():
    assert size(LACE) == 3


def test_what_a_part_was_before():
    was = write(SILK).replace("1.3 7", "2.5 7")
    assert write(earlier(SILK, image(was))) == was
    grown = part(f"(max {write(SILK)} (seeds 9 137 0.2))")
    assert earlier(grown, image(write(SILK))) == SILK
    assert earlier(SILK, image(write(grown))) == SILK
    assert earlier(SILK, image(write(LACE))) is None
