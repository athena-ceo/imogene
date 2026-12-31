# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""Body shapes and behaviours: which formulas are ones, and what they do in an image."""

from random import Random

import pytest

from imogene_genome import ExpressionError, Rules, breed, check, first, hosts, read, settle, write
from imogene_genome.living import ANYTHING, Rule, kind

HUMPS = Rule.of("(add 0.4 (mul 1.2 (wave (mul along 3))))")
ENDS = Rule.of("(max (less 1.6 (mul along 1.6)) (mul along 1.7))")
SAFE = Rule.of("(if (> danger 0.1) hurt (rising tired))", "rest")
OLD = Rule.of("(max hunger age)", "eat")
ALL = (HUMPS, ENDS, SAFE, OLD)
HOST = read("(image (form (max (cells 3 4) (noise 1.2 5))) (light (relief form 0.5 2)) (colour (palette form maroon coral antiquewhite)))")


@pytest.mark.parametrize(
    ("text", "urge"),
    [("(add 1", ""), ("odd", ""), ("hunger", ""), ("0.5", ""), ("(wave along along)", ""), ("(> along 1)", ""), ("(add along (> along 1))", ""), ("(mul along 9)", ""), ("teal", ""), ("(noise along 2)", ""),
     ("along", "rest"), ("(wave tired)", "rest"), ("tired", "sleep"), ("(rising eat)", "rest"), ("(rising (add tired tired))", "rest"), ("1", "rest"),
     ("(add tired " * 8 + "1" + ")" * 8, "rest")],
)  # fmt: skip
def test_what_is_no_formula_of_a_body_or_a_mind(text, urge):
    with pytest.raises(ExpressionError):
        Rule.of(text, urge)


def test_what_one_listens_to():
    assert [write(h) for h in SAFE.heard] == ["danger", "hurt", "(rising tired)"]
    assert [write(h) for h in ENDS.heard] == ["along"]


def test_a_shape_reads_the_form_and_stays_within_what_can_be_seen():
    own = read("(free (grey (noise 1 2)))").args[0].args[0]
    assert write(HUMPS.image([own])) == "(mul 0.625 (add 0.4 (mul 1.2 (bands (noise 1 2) 3))))"
    assert write(Rule.of("(add 0.4 (wave along))").image([own])) == "(mul 0.714 (add 0.4 (bands (mul (noise 1 2) 0.5) 2)))"
    # the difference of images has no sign, so that of bodies is made of the larger
    assert "(sub (max 1.6 (mul (noise 1 2) 1.6)) (mul (noise 1 2) 1.6))" in write(ENDS.image([own]))


def test_a_behaviour_chooses_among_patterns():
    a, b, c = (read(f"(free (grey {t}))").args[0].args[0] for t in ("(noise 1 2)", "(cells 3 4)", "(veins 3 4)"))
    assert write(SAFE.image([a, b, c])) == "(if (> (noise 1 2) 0.1) (cells 3 4) (veins 3 4))"


@pytest.mark.parametrize("guest", ALL, ids=lambda r: write(r.node))
def test_an_image_takes_one_in(guest):
    seen = set()
    for seed in range(12):
        met = settle(HOST, guest, Random(seed), Rules(keep=frozenset({"light", "colour"})))
        check(met.expression)
        assert met.expression.args[1:] == HOST.args[1:] and hosts(met.expression, guest)
        assert (met.changes[0].what, met.changes[0].after) == ("settled", write(guest.node))
        seen.add(write(met.expression))
    assert len(seen) > 2  # it can live in more than one place


def test_images_from_chance_take_them_in_as_well():
    rng = Random(4)
    for guest in ALL:
        met = [settle(b.expression, guest, rng) for b in first(20, Random(8))]
        assert sum(m is not None for m in met) >= 15


def test_a_brood_meets_them_and_may_go_on():
    rules = Rules(pond=tuple((g, 1.0) for g in ALL), share=0.5)
    parents = [HOST]
    for seed in range(3):
        brood = breed(parents, 24, Random(seed), rules)
        assert sum(any(c.what == "settled" for c in b.changes) for b in brood) > 3
        for b in brood:
            check(b.expression)
        parents = [b.expression for b in brood[:4]]


def test_where_only_some_genes_are_allowed_only_what_is_made_of_them_gets_in():
    rules = Rules(genes=frozenset({"noise", "max", "cells", "palette", "relief", "form"}), pond=((HUMPS, 1.0), (OLD, 1.0)), share=1.0)
    assert OLD.words == {"max"} and not HUMPS.words <= rules.genes
    assert not any(hosts(b.expression, HUMPS) for b in breed([HOST], 24, Random(1), rules))


def test_kinds_differ_by_more_than_constants():
    assert kind("(add 0.4 (mul 1.2 along))") == kind("(add 1 (mul 2 along))") != kind("(add 0.4 along)")
    assert not HUMPS.lives_in(HOST) and HUMPS.lives_in(read("(free (grey %s))" % write(HUMPS.image([HOST.args[0].args[0]]))))
    assert ANYTHING not in HOST.args
