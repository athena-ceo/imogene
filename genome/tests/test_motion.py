# Copyright (c) 2026 Athena Decision Systems SAS. MIT licence, see LICENSE.
"""An image may say how it moves. Motion is inherited, and changes nothing else."""

from random import Random

import pytest

from imogene_genome import RHYTHMS, ExpressionError, Motion, animate, at_rest, breed, first, mate, measure, motion_of, mutate, offers, parse, read, still, write
from imogene_genome.language import motion

IMAGE = "(image (form (cells 3 8)) (light 0.9) (colour (shade coral form)))"
FREE = "(free (look photo))"
MOVES = "(motion (wander 0.66 0.37))"


def _with(text, part):
    return f"{text[:-1]} {part})"


@pytest.mark.parametrize("rhythm", RHYTHMS)
@pytest.mark.parametrize("image", [IMAGE, FREE])
def test_a_motion_is_read_written_and_taken_away(image, rhythm):
    text = _with(image, f"(motion ({rhythm} 0.5 1))")
    n = read(text)
    assert write(n) == text and motion_of(n) == Motion(rhythm, 0.5, 1)
    assert write(still(n)) == image and still(read(image)) == read(image)
    assert measure(n) == measure(read(image))  # moving never puts an image over the limits


@pytest.mark.parametrize("image", [IMAGE, FREE])
@pytest.mark.parametrize(
    "part, code, seen, nearest",
    [
        ("(motion (wonder 0.5 0.5))", "no_function", "wonder", "wander"),
        ("(motion (cells 3 8))", "no_function", "cells", None),
        ("(motion (wander 0.5))", "arguments", "wander", None),
        ("(motion (wander 0.5 2))", "range", "2", None),
        ("(motion (wander 0.5 x))", "plain_number", "x", None),
        ("(motion 0.5)", "one_rhythm", "motion", None),
        ("(motion (wander 0.5 0.5) (beat 0.5 0.5))", "one_rhythm", "motion", None),
    ],
)
def test_a_mistake_in_a_motion_is_found(image, part, code, seen, nearest):
    text = _with(image, part)
    with pytest.raises(ExpressionError) as e:
        parse(text)
    assert (e.value.code, text[slice(*e.value.at)], e.value.nearest) == (code, seen, nearest)


@pytest.mark.parametrize(
    "text, code",
    [
        (f"(image {MOVES} (form x) (light 1) (colour coral))", "three_parts"),
        (f"(image (form x) (light 1) {MOVES})", "three_parts"),
        (_with(_with(IMAGE, MOVES), MOVES), "three_parts"),
        (f"(free {MOVES})", "not_inside"),
        (f"(free (add x {MOVES}))", "not_inside"),
        (_with(_with(FREE, MOVES), MOVES), "free_one"),
        ("(free (wander 0.5 0.5))", "no_function"),
        ("(free motion)", "no_function"),
        (f"{MOVES}", "bad_start"),
    ],
)
def test_a_motion_has_one_place(text, code):
    with pytest.raises(ExpressionError) as e:
        read(text)
    assert e.value.code == code


def test_a_misspelt_motion_is_recognised():
    with pytest.raises(ExpressionError) as e:
        read(_with(IMAGE, "(mottion (wander 0.5 0.5))"))
    assert e.value.nearest == "motion"


def test_an_image_without_a_motion_always_moves_in_the_same_way():
    images = [b.expression for b in first(200, Random(1))]
    ways = [motion_of(n) for n in images]
    assert ways == [motion_of(read(write(n))) for n in images]
    assert {w.rhythm for w in ways} == set(RHYTHMS) and len(set(ways)) > 190


def _family(seed=1):
    parents = [read(_with(IMAGE, "(motion (breathe 0.2 0.9))")), read(_with(IMAGE.replace("3 8", "5 2"), "(motion (beat 0.8 0.4))"))]
    return parents, breed(parents, 60, Random(seed))


def test_a_brood_is_the_same_whether_its_parents_move_or_not():
    parents, brood = _family()
    assert brood == breed([still(p) for p in parents], 60, Random(1))
    assert all(motion(b.expression) is None for b in brood)
    moved = animate(brood, parents, Random(1))
    assert [still(b.expression) for b in moved] == [b.expression for b in brood]


@pytest.mark.parametrize("boldness", [0, 0.4, 1])
def test_a_child_moves_like_one_of_its_parents(boldness):
    parents, brood = _family()
    most, others = (0.16 + 0.5 * boldness) / 2 + 0.006, 0
    for b in animate(brood, parents, Random(2), boldness):
        assert read(write(b.expression)) == b.expression
        change, now = b.changes[-1], motion_of(b.expression)
        assert change.what == "motion" and change.after == write(motion(b.expression))
        k = b.parents[change.parent or 0]
        before = motion_of(parents[k])
        assert change.before == write(before.node)
        assert abs(now.pace - before.pace) <= most and abs(now.reach - before.reach) <= most
        others += now.rhythm != before.rhythm
    assert others < 25


def test_a_motion_can_be_kept():
    parents, brood = _family()
    for b in animate(brood, parents, Random(3), 1, {"motion"}):
        assert motion_of(b.expression) == motion_of(parents[b.parents[0]])
        assert all(c.what != "motion" for c in b.changes)


def test_first_images_move_as_they_would_have_anyway():
    brood = first(30, Random(4))
    for b, m in zip(brood, animate(brood, [], Random(4))):
        assert motion(m.expression) and motion_of(m.expression) == motion_of(b.expression)


def test_a_motion_waits_in_images_at_rest():
    parents, brood = _family()
    assert all(motion(b.expression) == motion(parents[b.parents[0]]) for b in at_rest(brood, parents))
    plain = [still(p) for p in parents]
    assert at_rest(brood, plain) == brood
    assert at_rest(first(5, Random(1)), []) == first(5, Random(1))


def test_moving_images_also_mutate_and_mate_as_they_are():
    (a, b), _ = _family()
    for seed in range(200):
        assert motion(mutate(a, Random(seed)).expression) == motion(a)
        child = mate(a, b, Random(seed))
        assert child is None or motion(child.expression) in (motion(a), motion(b))


def test_what_is_offered_keeps_the_motion():
    n = read(_with(IMAGE, MOVES))
    found = [new for _, new in offers(n, (0, 0), False)]
    assert len(found) > 10 and all(motion(new) == motion(n) for new in found)
    for path in ((3,), (3, 0), (3, 0, 0)):
        for around in (False, True):
            assert not list(offers(n, path, around))
