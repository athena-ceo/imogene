# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
import pytest

from imogene_genome import COLOURS, GENES, ExpressionError, measure, read, write
from imogene_genome.catalogue import TYPES, Setting
from imogene_genome.language import tree

SHELL = "(image (form (at (ridge (noise 2 7)) (petals here 5))) (light (relief form 0.6 2)) (colour (palette form midnightblue coral linen)))"


def test_reads_and_writes_back_unchanged():
    assert write(read(SHELL)) == SHELL


def test_layout_and_comments_do_not_matter():
    text = SHELL.replace(" (light", "\n  ; lit from the left\n  (light").replace("(form", "(form\n   ")
    assert read(text) == read(SHELL)


@pytest.mark.parametrize("name", COLOURS)
def test_a_colour_has_one_name_and_one_value(name):
    text = f"(free {name})"
    assert write(read(text)) == text
    assert name not in GENES


def test_a_near_miss_is_not_named():
    assert write(read("(free #(1 0.498 0.314))")) == "(free #(1 0.498 0.314))"
    r, g, b = COLOURS["coral"]
    assert write(read(f"(free #({r} {g} {b}))")) == "(free coral)"


@pytest.mark.parametrize(
    ("text", "part"),
    [
        ("", "empty"),
        ("(image", "missing"),
        ("(free x))", "after the end"),
        ("(free (nose 2 7))", "no function called « nose »"),
        ("(free (add x))", "takes 2 arguments, not 1"),
        ("(free (noise x 7))", "plain number"),
        ("(free (noise 99 7))", "from 0.6 to 5"),
        ("(free (noise 2 7.5))", "whole number"),
        ("(free form)", "only be used in the light and colour parts"),
        ("(free (free x))", "cannot be inside"),
        ("(free #(1 2))", "three numbers"),
        ("(noise 2 7)", "starts with"),
        ("(image (form x) (colour red) (light 1))", "in this order"),
        ("(image (form red) (light 1) (colour red))", "gives a colour, but a number is needed"),
        ("(image (form (add x here)) (light 1) (colour red))", "gives a place, but a number"),
        ("(image (form (tone (draw (grey form)))) (light 1) (colour red))", "only be used in"),
        ("(free " + "(sin " * 40 + "x" + ")" * 41, "deeply"),
        ("(free (sin __import__))", "no function called"),
        ("(free x" + " " * 30_000 + ")", "too long"),
    ],
)
def test_mistakes_are_explained(text, part):
    with pytest.raises(ExpressionError, match="(?s).*" + __import__("re").escape(part)):
        read(text)


def test_the_free_form_accepts_any_type_anywhere():
    read("(free (add here (palette red x y noonlight)))".replace("noonlight", "coral"))


@pytest.mark.parametrize("other", ["(growth x 0 1)", "(diffusion x 0 4 1)", "(reef x 2 4 1)"])
def test_one_growing_pattern_at_most(other):
    read(f"(free (tone {other}))")
    with pytest.raises(ExpressionError, match="limit for growth"):
        read(f"(free (add (tone (growth y 0 2)) (tone {other})))")


def test_limits_hold():
    wide = "x"
    for _ in range(6):
        wide = f"(add {wide} {wide})"
    with pytest.raises(ExpressionError, match="limit for size"):
        read(f"(free {wide})")


def test_the_catalogue_is_coherent():
    for g in GENES.values():
        assert g.gives in (*TYPES, "T") and g.about and g.cost >= 0
        for t in g.takes:
            assert isinstance(t, Setting) and t.min < t.max or t in (*TYPES, "T")


def test_tree_is_plain_data():
    assert tree(read("(free (dissolve red x 0.5))")) == ["free", ["dissolve", {"rgb": [1, 0, 0]}, ["x"], 0.5]]
    assert measure(read(SHELL))["size"] == 9
