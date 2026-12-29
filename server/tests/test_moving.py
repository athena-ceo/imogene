# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""An evolution is still or moving, and can become the other without losing anything (Harley, 2026-12-24)."""

import pytest
from test_evolutions import CORAL, begin, breed, show

from imogene_genome import RHYTHMS, motion_of, read, still, write
from imogene_genome.language import motion

MOVES = f"{CORAL[:-1]} (motion (beat 0.8 0.4)))"


def turn(browser, e, moving):
    assert browser.patch(f"/api/evolutions/{e['id']}", json={"moving": moving}).status_code == 204
    return browser.get(f"/api/evolutions/{e['id']}").json()


def stored(images):
    """The formulas as they are kept, whatever the evolution makes of them."""
    from uuid import UUID

    from app.db import Sessions
    from app.models import Individual

    with Sessions() as db:
        return [db.get_one(Individual, UUID(i["id"])).formula for i in images]


def pictures(images):
    return [write(still(read(i["formula"]))) for i in images]


def test_an_evolution_is_still_unless_it_is_said_to_move(visitor):
    _, e = begin(visitor, origin="chance")
    assert e["moving"] is False
    g = breed(visitor, e["generation"], e["generation"]["images"][:2])["generation"]
    for i in e["generation"]["images"] + g["images"]:
        assert motion(read(i["formula"])) is None and all(c["what"] != "motion" for c in i["changes"])


@pytest.mark.parametrize("how", [{"origin": "chance"}, {"origin": "photo"}, {"origin": "formula", "formula": CORAL}, {"origin": "formula", "formula": MOVES}])
def test_the_first_images_are_the_same_and_move_as_they_were_seen_to(visitor, how):
    first, e = begin(visitor, **how, moving=True)
    images = e["generation"]["images"]
    assert e["moving"] and pictures(images) == pictures(first["images"])
    assert [i["motion"] for i in images] == [i["motion"] for i in first["images"]]
    assert all(motion(read(f)) for f in stored(images))
    _, rests = begin(visitor, **how, moving=False)
    assert not rests["moving"] and len(rests["generation"]["images"]) == len(images)


def test_what_grows_from_a_moving_image_moves_unless_it_is_said_not_to(visitor):
    assert begin(visitor, origin="formula", formula=MOVES)[1]["moving"]
    _, e = begin(visitor, origin="formula", formula=MOVES, moving=False)
    assert not e["moving"]
    assert {motion(read(i["formula"])) for i in e["generation"]["images"]} == {motion(read(MOVES))}


def test_children_move_like_their_parents(visitor):
    _, e = begin(visitor, origin="chance", moving=True)
    parents = e["generation"]["images"][:2]
    ways = {i["id"]: i["motion"] for i in parents}
    g = breed(visitor, e["generation"], parents, boldness=0)["generation"]
    for i in g["images"]:
        assert i["motion"]["rhythm"] in RHYTHMS
        assert any(abs(i["motion"]["pace"] - ways[p]["pace"]) < 0.09 and abs(i["motion"]["reach"] - ways[p]["reach"]) < 0.09 for p in i["parents"])
    assert any(c["what"] == "motion" for i in g["images"] for c in i["changes"])


def test_the_motion_can_be_kept_with_another_part(visitor):
    _, e = begin(visitor, origin="chance", moving=True)
    parent = e["generation"]["images"][0]
    e2 = breed(visitor, e["generation"], [parent], keep=["form", "motion"], boldness=1)
    assert e2["generation"]["keep"] == ["form", "motion"]
    more = visitor.post(f"/api/generations/{e2['generation']['id']}/more").json()["images"]
    for i in more:
        assert i["motion"] == parent["motion"]
        assert read(i["formula"]).args[0] == read(parent["formula"]).args[0]


def test_images_that_only_move_differently_are_not_bred_twice(visitor):
    _, e = begin(visitor, origin="chance", moving=True)
    g = breed(visitor, e["generation"], e["generation"]["images"][:1], boldness=0)["generation"]
    more = visitor.post(f"/api/generations/{g['id']}/more").json()
    assert len(set(pictures(more["images"]))) == len(more["images"]) > len(g["images"])
    show(visitor, more)
    again = visitor.post(f"/api/generations/{g['id']}/again").json()["generation"]
    assert not set(pictures(again["images"])) & set(pictures(more["images"]))


def test_switching_there_and_back_loses_nothing(visitor):
    _, e = begin(visitor, origin="chance")
    before = stored(e["generation"]["images"])
    moving = turn(visitor, e, True)
    assert moving["moving"]
    # images born still say how they move, the same way every time, and nothing was rewritten
    for i, was in zip(moving["generation"]["images"], e["generation"]["images"]):
        assert i["motion"] == was["motion"] and motion(read(i["formula"])) and i["tree"] == was["tree"]
    assert stored(e["generation"]["images"]) == before
    assert turn(visitor, e, False)["generation"] == e["generation"]
    # a generation bred at rest passes on the motion it does not show
    turn(visitor, e, True)
    child = show(visitor, breed(visitor, e["generation"], e["generation"]["images"][:1])["generation"])["images"][0]
    turn(visitor, e, False)
    visitor.get(f"/api/evolutions/{e['id']}")
    g = breed(visitor, {"id": child["generation"]}, [child])["generation"]
    assert {str(i["motion"]) for i in g["images"]} == {str(child["motion"])}


def test_only_its_owner_makes_it_move(member, visitor):
    _, e = begin(member, origin="chance")
    begin(visitor, origin="chance")
    assert visitor.patch(f"/api/evolutions/{e['id']}", json={"moving": True}).status_code == 404
    assert not member.get(f"/api/evolutions/{e['id']}").json()["moving"]


def test_the_playground_takes_an_image_with_its_motion(visitor):
    _, e = begin(visitor, origin="chance", moving=True)
    image = e["generation"]["images"][0]
    d = visitor.post(f"/api/playground/images/{image['id']}").json()
    assert d["text"] == image["formula"] and d["reading"]["motion"] == image["motion"]
    # the tree is what is drawn; the text and its places have the motion too
    assert d["reading"]["tree"] == image["tree"] and len(d["reading"]["tree"]) == 4
    assert d["text"][slice(*d["reading"]["places"]["3"])].startswith("(motion ")
    offered = visitor.post("/api/playground/offers", json={"text": d["text"], "path": "1.0"}).json()["genes"]
    assert offered and all(motion_of(read(o["formula"])) == motion_of(read(image["formula"])) for o in offered)
    assert visitor.post("/api/playground/offers", json={"text": d["text"], "path": "3.0"}).json()["genes"] == []
