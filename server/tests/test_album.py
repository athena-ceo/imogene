# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The album keeps portraits as they were taken, for the person who took them and nobody else."""

from io import BytesIO
from uuid import uuid4

import pytest
from PIL import Image
from test_journey import journey


def hang(browser, picture, name="Pip and family"):
    return browser.post("/api/album", files={"file": picture(120, 150)}, data={"name": name})


def test_a_portrait_is_kept_and_found_again_the_latest_first(member, picture):
    assert member.get("/api/album").json() == []
    first, last = hang(member, picture).json(), hang(member, picture, "  Pip  ").json()
    assert (first["name"], first["width"], first["height"], last["name"]) == ("Pip and family", 120, 150, "Pip")
    assert member.get("/api/album").json() == [last, first]
    got = member.get(f"/api/album/{first['id']}")
    assert "private" in got.headers["cache-control"]
    image = Image.open(BytesIO(got.content))
    assert (image.size, image.format, dict(image.getexif())) == ((120, 150), "JPEG", {})
    found = journey(member)
    assert (found["portrait"], found["portraits"]) == (last["id"], 2)


def test_a_portrait_is_removed_with_its_file(app, member, picture):
    from app.settings import settings

    id = hang(member, picture).json()["id"]
    assert (settings.photos / f"{id}.jpg").exists()
    assert member.delete(f"/api/album/{id}").status_code == 204
    assert not (settings.photos / f"{id}.jpg").exists()
    assert member.get("/api/album").json() == []
    for asked in (member.get, member.delete):
        assert asked(f"/api/album/{id}").json()["detail"]["code"] == "snapshot_missing"


def test_an_album_is_private(browser, member, picture):
    mine = hang(member, picture).json()["id"]
    other = browser()
    assert other.get("/api/album").status_code == 401
    assert hang(other, picture).status_code == 401
    other.post("/api/evolutions", json={"origin": "chance", "seed": 7, "shown": [0]})  # someone without an account
    assert other.get("/api/album").json() == []
    assert hang(other, picture).json()["detail"]["code"] == "account_needed"
    for id in (mine, uuid4()):
        for asked in (other.get, other.delete):
            assert asked(f"/api/album/{id}").status_code == 404
    assert member.get(f"/api/album/{mine}").status_code == 200


def test_a_portrait_is_not_a_photo(member, picture):
    id = hang(member, picture).json()["id"]
    assert member.get("/api/photos").json() == []
    assert member.get(f"/api/photos/{id}").status_code == 404


@pytest.mark.parametrize("name", ["", "   ", "x" * 101])
def test_a_portrait_has_a_name(member, picture, name):
    assert hang(member, picture, name).status_code == 422


def test_what_is_not_a_picture_is_refused(member):
    r = member.post("/api/album", files={"file": ("x.jpg", b"hello")}, data={"name": "Pip"})
    assert (r.status_code, r.json()["detail"]["code"]) == (415, "photo_unreadable")


def test_a_portrait_says_who_sat_while_that_one_is_known(browser, member, picture):
    pip = member.post("/api/creatures", json={"genes": {}, "name": "Pip", "skin": {"own": "coat"}}).json()["id"]
    sat = member.post("/api/album", files={"file": picture(120, 150)}, data={"name": "Pip", "sitter": pip}).json()
    assert (sat["sitter_id"], hang(member, picture).json()["sitter_id"]) == (pip, None)
    other = browser()
    account = {"name": "Ada", "email": "ada.sits@example.com", "password": "long enough"}
    assert other.post("/api/account", json=account).status_code == 201
    assert other.post("/api/album", files={"file": picture(120, 150)}, data={"name": "Pip", "sitter": pip}).status_code == 404
    # it is let go, and another after it: only the last can come back
    for id in (pip, member.post("/api/creatures", json={"genes": {}, "name": "Rosa", "skin": {"own": "coat"}}).json()["id"]):
        assert member.patch(f"/api/creatures/{id}", json={"kept": False}).status_code == 204
    assert [s["sitter_id"] for s in member.get("/api/album").json()] == [None, None]
