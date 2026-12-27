# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A menagerie stays with its owner's account, and remembers what each creature descends from."""

from pathlib import Path
from runpy import run_path
from uuid import uuid4

import pytest
from test_evolutions import begin
from test_island import keep

GENES = {"pace": 0.7, "trunk": {"length": 1.2, "eye": False, "limbs": []}}


def born(browser, name="Pip 1", **more):
    r = browser.post("/api/creatures", json={"genes": GENES, "name": name, "skin": {"own": "Blue cells"}, **more})
    assert r.status_code == 201, r.text
    return r.json()


def there(browser):
    r = browser.get("/api/creatures")
    assert r.status_code == 200
    return r.json()


def names(browser):
    return {c["name"]: c["kept"] for c in there(browser)["creatures"]}


def change(browser, creature, **what):
    r = browser.patch(f"/api/creatures/{creature['id']}", json=what)
    assert r.status_code == 204, r.text


def first_image(browser, **more):
    return begin(browser, origin="chance", **more)[1]["generation"]["images"][0]["id"]


def test_a_creature_is_kept_whole_with_its_parents(member):
    a, b = born(member, "Reverie", founder="Reverie"), born(member, "Pip 2", kept=False)
    child = born(member, "Child", parents=[a["id"], b["id"]])
    assert child["genes"] == GENES and child["parents"] == [a["id"], b["id"]]
    assert there(member)["creatures"] == [a, b, child]
    twice = born(member, "Alone", parents=[a["id"], a["id"]])  # crossed with itself, it has one parent
    assert twice["parents"] == [a["id"]]


def test_those_everyone_begins_with_are_there_once_and_stay_away_when_let_go(member):
    one = born(member, "Pip", founder="Pip")
    change(member, one, kept=False)
    again = born(member, "Another name", founder="Pip")
    assert (again["id"], again["name"], again["kept"]) == (one["id"], "Pip", False)
    assert names(member) == {"Pip": False}


def test_a_creature_is_renamed_and_dressed_in_ones_own_image_which_outlives_the_garden(member):
    image = first_image(member)
    kept = member.put("/api/kept", json={"image": image, "name": "Low tide"}).json()["kept"]
    c = born(member)
    change(member, c, name="  Dot ", skin={"image": image})
    found = there(member)
    assert found["creatures"][0]["name"] == "Dot" and found["creatures"][0]["skin"] == {"image": image}
    worn = found["images"][image]
    assert worn["name"] == "Low tide" and worn["formula"] and worn["tree"]
    assert member.delete(f"/api/kept/{kept}").status_code == 204
    assert there(member)["images"][image]["formula"] == worn["formula"]
    change(member, c, skin={"own": "Scales"})
    assert there(member)["images"] == {} and there(member)["creatures"][0]["skin"] == {"own": "Scales"}


def test_the_last_one_let_go_can_be_brought_back_with_its_parents(member):
    old = born(member, "Old", kept=False)
    young = born(member, "Young", parents=[old["id"]])
    other = born(member, "Other")
    change(member, young, kept=False)
    assert names(member) == {"Old": False, "Young": False, "Other": True}
    change(member, young, kept=True)
    assert next(c for c in there(member)["creatures"] if c["name"] == "Young")["parents"] == [old["id"]]
    change(member, young, kept=False)
    change(member, other, kept=False)
    assert names(member) == {"Other": False}


def test_one_let_go_stays_only_while_others_descend_from_it(member):
    old = born(member, "Old")
    middle = born(member, "Middle", parents=[old["id"]], kept=False)
    beside = born(member, "Beside", kept=False)
    young = born(member, "Young", parents=[middle["id"], beside["id"]])
    change(member, old, kept=False)
    assert names(member) == {"Old": False, "Middle": False, "Beside": False, "Young": True}
    change(member, old, kept=True)
    change(member, young, kept=False)
    change(member, born(member, "Later"), kept=False)
    assert names(member) == {"Old": True, "Later": False}


@pytest.mark.parametrize("wrong", [
    {"skin": {}}, {"skin": {"own": "Scales", "image": str(uuid4())}}, {"name": " "}, {"name": "x" * 61}, {"genes": {"long": "x" * 12_000}},
    {"genes": [1]}, {"founder": "Pip", "parents": [str(uuid4())]}, {"parents": [str(uuid4())] * 3},
])
def test_what_is_no_creature_is_refused(member, wrong):
    assert member.post("/api/creatures", json={"genes": GENES, "name": "Pip", "skin": {"own": "Scales"}, **wrong}).status_code == 422


def test_a_menagerie_is_its_owners_alone(member, visitor, browser):
    mine, image = born(member), first_image(member)
    begin(visitor, origin="chance")
    assert there(visitor) == {"creatures": [], "images": {}} == there(browser())
    body = {"genes": GENES, "name": "Pip", "skin": {"own": "Scales"}}
    assert visitor.post("/api/creatures", json=body).json()["detail"]["code"] == "account_needed"
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"}).status_code == 201
    theirs = born(other)
    for r, code in [
        (other.patch(f"/api/creatures/{mine['id']}", json={"name": "Taken"}), "creature_missing"),
        (other.patch(f"/api/creatures/{theirs['id']}", json={"skin": {"image": image}}), "image_missing"),
        (other.post("/api/creatures", json={**body, "parents": [mine["id"]]}), "creature_missing"),
        (other.post("/api/creatures", json={**body, "skin": {"image": image}}), "image_missing"),
    ]:
        assert (r.status_code, r.json()["detail"]["code"]) == (404, code)
    assert there(member)["creatures"] == [mine]


def test_a_menagerie_goes_with_whoever_leaves(member):
    [kept] = keep(member)
    image = next(k["id"] for k in member.get("/api/kept").json() if k["kept"] == kept)
    a = born(member, skin={"image": image})
    born(member, "Child", parents=[a["id"]])
    assert member.post("/api/account/leave", json={"password": "correct horse"}).status_code == 204
    assert there(member) == {"creatures": [], "images": {}}


def test_a_creature_kept_before_there_were_knees_is_given_what_it_lacks_and_nothing_else():
    complete = run_path(str(Path(__file__).parents[1] / "alembic/versions/0017_bones.py"))["complete"]
    old = {"pace": 0.7, "trunk": {"length": 1.2, "limbs": [{"rows": 2, "part": {"length": 1, "limbs": []}}]}}
    new = complete(old)
    assert new["pace"] == 0.7 and new["balance"] == new["pupil"] == 0 and set(new["mouth"]) == {"wide", "round", "bite"}
    leg = new["trunk"]["limbs"][0]
    assert leg["rows"] == 2 and leg["part"] == {"length": 1, "joints": 0, "bend": 0, "limbs": []}
    assert complete(new) == new
