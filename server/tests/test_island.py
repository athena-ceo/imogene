# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Someone's island, and what they chose for it, stay with their account and are nobody else's."""

from base64 import b64encode
from uuid import uuid4

import pytest
from test_evolutions import begin


def keep(browser, many=1):
    _, e = begin(browser, origin="chance")
    return [browser.put("/api/kept", json={"image": i["id"], "name": ""}).json()["kept"] for i in e["generation"]["images"][:many]]


def island(browser):
    r = browser.get("/api/island")
    assert r.status_code == 200
    return r.json()


def chosen(browser):
    return island(browser)["worn"]


HILLS = b64encode(bytes(k % 256 for k in range(128 * 128))).decode()


def test_each_person_has_an_island_of_their_own_from_the_start(member, browser):
    first = island(member)
    assert first["worn"] == {} and first["free"] == [] and set(first["land"]) == {"seed"}
    assert island(member) == first
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"}).status_code == 201
    assert island(other)["land"] != first["land"]


def test_an_island_is_reshaped_and_what_was_put_on_it_stays(member, browser):
    [mine] = keep(member)
    member.put("/api/island/sky", json={"kept": mine})
    for land in ({"seed": 7}, {"seed": 7, "relief": HILLS}, {"seed": 999_999_999}):  # a land by chance is no longer that of an image
        assert member.put("/api/island", json=land).status_code == 204
        assert island(member) == {"land": land, "worn": {"sky": {"kept": mine}}, "free": [], "alive": False}
    assert member.delete("/api/kept/" + mine).status_code == 204
    assert island(member) == {"land": {"seed": 999_999_999}, "worn": {}, "free": [], "alive": False}


def test_on_another_land_imogene_places_only_what_is_kept_from_then_on(member):
    before = keep(member, 2)
    assert set(island(member)["free"]) == set(before)
    member.put("/api/island", json={"seed": 7})
    assert island(member)["free"] == []
    after = keep(member)
    assert island(member)["free"] == after
    member.put("/api/island", json={"seed": 8})
    assert island(member)["free"] == []


def test_a_photo_is_worn_as_it_is_until_it_is_removed(member, browser, picture):
    photo = member.post("/api/photos", files={"file": picture()}).json()["id"]
    kept = member.put(f"/api/photos/{photo}/kept").json()
    assert (kept["formula"], kept["photos"], kept["filter"]) == ("(free (look photo))", [photo, None], True)
    assert member.put(f"/api/photos/{photo}/kept").json() == kept and len(member.get("/api/kept").json()) == 1
    assert member.get("/api/evolutions").json() == []  # it begins no evolution
    assert island(member)["free"] == []  # and is only where the person puts it
    assert member.put("/api/island/sky", json={"kept": kept["kept"]}).status_code == 204
    assert chosen(member) == {"sky": {"kept": kept["kept"]}}
    # nobody else can wear it
    other = browser()
    other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"})
    assert other.put(f"/api/photos/{photo}/kept").status_code == 404
    [image] = keep(member)
    assert member.delete(f"/api/photos/{photo}").status_code == 204
    assert [k["kept"] for k in member.get("/api/kept").json()] == [image] and chosen(member) == {}


@pytest.mark.parametrize("land", [{}, {"seed": -1}, {"seed": 1_000_000_000}, {"seed": 1, "relief": HILLS[:-8]}, {"seed": 1, "relief": "AAAA" + HILLS}, {"seed": 1, "relief": "not heights"}])
def test_a_land_that_could_not_be_drawn_is_refused(member, land):
    before = island(member)
    assert member.put("/api/island", json=land).status_code == 422
    assert island(member) == before


def test_an_island_goes_with_whoever_leaves(member):
    from app.db import engine
    from sqlalchemy import text

    member.put("/api/island", json={"seed": 7, "relief": HILLS})
    count = lambda: engine.connect().execute(text("select count(*) from island")).scalar()
    before = count()
    assert member.post("/api/account/leave", json={"password": "correct horse"}).status_code == 204
    assert count() == before - 1


def test_choices_are_kept_changed_and_taken_back(member):
    one, two = keep(member, 2)
    assert chosen(member) == {}
    for place, kept in [("sky", one), ("sea", one), ("sky", two)]:
        assert member.put(f"/api/island/{place}", json={"kept": kept}).status_code == 204
    assert chosen(member) == {"sky": {"kept": two}, "sea": {"kept": one}}
    for _ in range(2):  # taking back what was never chosen changes nothing
        assert member.delete("/api/island/sky").status_code == 204
    assert chosen(member) == {"sea": {"kept": one}}


def test_imogenes_own_images_are_worn_before_anything_is_kept(member):
    assert member.put("/api/island/sky", json={"own": "shell"}).status_code == 204
    assert chosen(member) == {"sky": {"own": "shell"}}
    [mine] = keep(member)
    for image in ({"kept": mine}, {"own": "sea"}):  # one takes the place of the other, both ways
        assert member.put("/api/island/sky", json=image).status_code == 204
        assert chosen(member) == {"sky": image}
    for image in ({}, {"kept": mine, "own": "sea"}, {"own": "Not a name"}):
        assert member.put("/api/island/sky", json=image).status_code == 422


def test_a_choice_goes_with_its_image(member):
    one, two = keep(member, 2)
    member.put("/api/island/sky", json={"kept": one})
    member.put("/api/island/sea", json={"kept": two})
    assert member.delete(f"/api/kept/{one}").status_code == 204
    assert chosen(member) == {"sea": {"kept": two}}


def test_an_island_needs_an_account_and_wears_only_its_owners_images(member, visitor, browser, picture):
    [mine] = keep(member)
    begin(visitor, origin="chance")
    for nobody in (visitor, browser()):
        assert nobody.get("/api/island").status_code in (401, 403)
    assert visitor.put("/api/island", json={"seed": 1}).json()["detail"]["code"] == "account_needed"
    assert visitor.put("/api/island/sky", json={"kept": mine}).json()["detail"]["code"] == "account_needed"
    assert visitor.delete("/api/island/sky").json()["detail"]["code"] == "account_needed"
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"}).status_code == 201
    for kept in (mine, str(uuid4())):
        r = other.put("/api/island/sky", json={"kept": kept})
        assert (r.status_code, r.json()["detail"]["code"]) == (404, "image_missing")
    member.put("/api/island/sky", json={"kept": mine})
    other.delete("/api/island/sky")
    assert chosen(other) == {} and chosen(member) == {"sky": {"kept": mine}}


@pytest.mark.parametrize("place", ["Sky", "a" * 21, "sky1", "the-sky"])
def test_a_place_has_a_plain_name(member, place):
    [mine] = keep(member)
    assert member.put(f"/api/island/{place}", json={"kept": mine}).status_code == 422
