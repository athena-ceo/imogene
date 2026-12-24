# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import claude
import pytest
from test_criteria import small
from test_evolutions import begin
from test_words import address, refused, words  # noqa: F401  the stand-in for Claude


def name(browser, image, colour="navy", language="en", **more):
    return browser.post(f"/api/images/{image}/name", json={"language": language, "picture": small(colour), **more})


@pytest.fixture
def images(visitor):
    return [i["id"] for i in begin(visitor, origin="chance")[1]["generation"]["images"]]


def test_an_image_is_named_after_what_it_evokes_once_in_each_language(visitor, images):
    assert name(visitor, images[0]).json() == {"name": "Low tide"}
    assert name(visitor, images[0]).json() == {"name": "Low tide"} and len(claude.asked) == 1
    assert name(visitor, images[0], language="fr").json() == {"name": "Marée basse"}
    assert name(visitor, images[1], "orange").json() == {"name": "Embers"}
    assert len(claude.asked) == 3 and all("haiku" in a["model"] for a in claude.asked)


def test_an_image_made_from_a_photo_is_never_shown_to_claude_for_its_name(member, picture):
    photo = member.post("/api/photos", files={"file": ("a.jpg", picture())}).json()["id"]
    _, e = begin(member, origin="photo", photos=[photo])
    member.patch(f"/api/evolutions/{e['id']}", json={"photo_seen": True})  # to be judged, which is another matter
    filters = [i for i in e["generation"]["images"] if "photo" in i["formula"]]
    assert filters and all(refused(name(member, i["id"])) == (409, "photo_unseen") for i in filters)
    assert claude.asked == []


def test_only_ones_own_images_are_named_and_only_from_a_small_picture(visitor, member, images):
    assert refused(name(member, images[0])) == (404, "image_missing")
    for wrong in ({"picture": small("navy", "PNG")}, {"picture": "A" * 200_004}, {"language": "de"}):
        assert name(visitor, images[0], **wrong).status_code == 422
    assert claude.asked == []


def test_naming_has_a_limit_of_its_own(visitor, images, words, monkeypatch):  # noqa: F811
    monkeypatch.setattr(words, "names_a_day", 1)
    monkeypatch.setattr(words, "words_a_day", 1)
    assert name(visitor, images[0]).status_code == 200
    assert refused(name(visitor, images[1])) == (429, "name_limit")
    assert name(visitor, images[0]).status_code == 200  # it has its name already
    assert visitor.post("/api/words", json={"text": "coral"}).status_code == 201
    monkeypatch.setattr(words, "claude_a_day", 0)
    assert refused(name(visitor, images[1])) == (429, "name_limit")


def test_a_name_is_not_a_formula_to_begin_with(visitor, images):
    from app.db import engine
    from sqlalchemy import text

    name(visitor, images[0])
    with engine.connect() as db:
        asking = str(db.scalar(text("select id from asking where kind = 'name' order by created desc limit 1")))
    assert refused(visitor.post("/api/first", json={"origin": "words", "asking": asking})) == (404, "words_missing")
