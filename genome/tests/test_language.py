# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
import pytest

from imogene_genome import COLOURS, GENES, ExpressionError, measure, read, write
from imogene_genome.catalogue import TYPES, Setting
from imogene_genome.language import idle, tree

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


def _free(text):
    return read(f"(free {text})")


def test_a_choice_gives_what_it_chooses_between():
    for form in ("(if (> x y) (noise 2 3) 0.5)", "(at (cells 3 4) (if (passes x 0.5 0.2) here (turn here 1)))"):
        read(f"(image (form {form}) (light 0.8) (colour teal))")
    read("(image (form x) (light 0.8) (colour (if (and (> x y) (not (> form 0.5))) teal coral)))")


@pytest.mark.parametrize(
    "form, code",
    [
        ("(if x y radius)", "wrong_type"),  # a value is not a truth
        ("(add x (> x y))", "wrong_type"),  # nor a truth a value
        ("(if (> x y) x here)", "wrong_type"),
        ("(at x start)", "not_repeated"),
        ("(at (tone (growth (at x start) 1 1)) (repeat (turn here 1) 2))", "not_repeated"),
        ("(echoes (at x start) (turn here 1) 2 0.5)", "not_repeated"),  # only the move is made again
        ("(at x (repeat (at start (warp here (tone (growth (at x start) 1 1)) x)) 2))", "not_repeated"),  # a picture is an image of its own
        ("it", "not_named"),
        ("(with (add it it) (sin it))", "not_named"),
        ("(at x (repeat (turn here 1) 7))", "whole_range"),
        ("(at x (repeat (turn here 1) x))", "plain_number"),
    ],
)
def test_words_that_mean_nothing_there_are_refused(form, code):
    with pytest.raises(ExpressionError) as wrong:
        read(f"(image (form {form}) (light 0.8) (colour teal))")
    assert wrong.value.code == code


def test_a_name_can_be_used_in_what_has_another():
    _free("(with (with (add it x) (sin it)) y)")
    _free("(at x (repeat (repeat (warp here (at x start) y) 2) 2))")


HERE = GENES["here"].cost


@pytest.mark.parametrize(
    "text, cost",
    [
        ("(add (cells 3 4) (cells 3 4))", 1 + GENES["cells"].cost),  # the same thing at the same place is worked out once
        ("(add (cells 3 4) (cells 3 5))", 1 + 2 * GENES["cells"].cost),
        ("(with (add it it) (cells 3 4))", 1 + GENES["cells"].cost),
        ("(with (add it (at it (turn here 1))) (cells 3 4))", 2 + HERE + 2 * GENES["cells"].cost),
        ("(at x (repeat (turn here 1) 5))", 1 + 5 * (1 + 1 + HERE)),
        ("(at x (repeat (repeat (turn here 1) 5) 3))", 1 + 3 + 3 * 5 * (2 + HERE)),
        ("(echoes (cells 3 4) (turn here 1) 4 0.5)", 4 + 4 * GENES["cells"].cost + 3 * (1 + HERE)),
        ("(at (tone (growth x 1 1)) (repeat (turn here 1) 3))", GENES["tone"].cost + GENES["growth"].cost + 1 + 3 * (2 + HERE)),
        ("(add (tone (edges photo)) (at (tone (edges photo)) (turn here 1)))", 2 + HERE + 2 * GENES["tone"].cost + GENES["edges"].cost + GENES["photo"].cost),  # drawn once, looked at twice
    ],
)
def test_the_cost_is_what_there_is_to_work_out(text, cost):
    assert measure(_free(text))["cost"] == cost


def test_moves_within_moves_are_refused_at_once():
    text = "here"
    for i in range(6):
        text = f"(repeat (turn {text} {i}) 6)"
    with pytest.raises(ExpressionError) as wrong:
        _free(text)
    assert wrong.value.code == "over_limit"


def test_what_does_nothing_is_known():
    for text, count in [
        ("(at x (repeat (turn here 1) 3))", 0),
        ("(at x (repeat here 3))", 1),
        ("(at x (repeat (at here here) 3))", 1),
        ("(at x (repeat (turn start 1) 3))", 1),
        ("(at x (repeat (at start (turn here 1)) 3))", 1),
        ("(with (sin it) x)", 0),
        ("(with it x)", 1),
        ("(with (sin x) y)", 1),
        ("(with (with (sin it) y) x)", 1),
    ]:
        assert idle(_free(text)) == count, text
