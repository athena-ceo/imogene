# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone chose for their island stays with their account, and is nobody else's."""

from uuid import uuid4

import pytest
from test_evolutions import begin


def keep(browser, many=1):
    _, e = begin(browser, origin="chance")
    return [browser.put("/api/kept", json={"image": i["id"], "name": ""}).json()["kept"] for i in e["generation"]["images"][:many]]


def chosen(browser):
    r = browser.get("/api/island")
    assert r.status_code == 200
    return r.json()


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
    assert chosen(visitor) == {} == chosen(browser())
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
