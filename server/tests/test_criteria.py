# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
from base64 import b64encode
from io import BytesIO

import claude
import pytest
from PIL import Image
from test_evolutions import begin, breed
from test_words import address, refused, words  # noqa: F401  the stand-in for Claude

COLD = {"name": "Cold", "lacking": "Warm", "measure": None, "always": False}
CALM = {"name": "Calm", "lacking": "Not calm", "measure": "calm", "always": False}


def small(colour, format="JPEG"):
    out = BytesIO()
    Image.new("RGB", (224, 172), colour).save(out, format)
    return b64encode(out.getvalue()).decode()


def look_for(browser, e, text):
    return browser.put(f"/api/evolutions/{e['id']}/look-for", json={"text": text})


def look(browser, e, **images):
    return browser.post(f"/api/generations/{e['generation']['id']}/marks", json={"images": {k[1:]: v for k, v in images.items()}})


@pytest.fixture
def e(visitor):
    return begin(visitor, origin="chance")[1]


def test_what_one_looks_for_is_read_once_and_kept(visitor, e):
    assert (e["look_for"], e["criteria"], e["photo_seen"]) == ("", [], False)
    said = {"look_for": "calm and cold", "criteria": [COLD, CALM]}
    assert look_for(visitor, e, " calm and cold ").json() == said
    assert look_for(visitor, e, "calm and cold").json() == said
    assert len(claude.asked) == 1 and "haiku" in claude.asked[0]["model"] and "fallbacks" not in claude.asked[0]
    again = visitor.get(f"/api/evolutions/{e['id']}").json()
    assert {k: again[k] for k in said} == said


def test_it_can_be_corrected_and_what_is_always_wanted_stays_so(visitor, e):
    look_for(visitor, e, "calm and cold")
    path = f"/api/evolutions/{e['id']}"
    assert visitor.patch(path, json={"criteria": [{**COLD, "always": True}]}).status_code == 204
    assert visitor.get(path).json()["criteria"] == [{**COLD, "always": True}]
    assert look_for(visitor, e, "calm, cold").json()["criteria"] == [{**COLD, "always": True}, CALM]
    assert look_for(visitor, e, "").json() == {"look_for": "", "criteria": []}
    assert visitor.patch(path, json={"criteria": [{**COLD, "measure": "beauty"}]}).status_code == 422
    assert visitor.patch(path, json={"criteria": [CALM] * 9}).status_code == 422


@pytest.mark.parametrize("text,answer", [("a breakdown", (503, "words_unavailable")), ("hello", (422, "criteria_empty")),
    ("forbidden", (422, "criteria_empty"))])  # fmt: skip
def test_when_nothing_is_understood_what_was_looked_for_stays(visitor, e, text, answer):
    look_for(visitor, e, "calm")
    assert refused(look_for(visitor, e, text)) == answer
    assert visitor.get(f"/api/evolutions/{e['id']}").json()["criteria"] == [CALM]


def test_claude_marks_only_what_cannot_be_measured(visitor, e):
    assert look(visitor, e, _0=small("navy")).json() == {}
    look_for(visitor, e, "calm")
    assert look(visitor, e, _0=small("navy")).json() == {} and len(claude.asked) == 1
    look_for(visitor, e, "calm and cold")
    assert look(visitor, e, _0=small("navy"), _7=small("orange")).json() == {"0": {"Cold": 1.0}, "7": {"Cold": 0.0}}
    told = claude.asked[-1]["messages"][0]["content"]
    assert [c["text"] for c in told if c["type"] == "text"][:2] == ["Image 0:", "Image 7:"]
    assert "1. Cold" in told[-1]["text"] and "Calm" not in told[-1]["text"]


def test_only_small_pictures_of_the_generation_are_shown_to_claude(visitor, e):
    look_for(visitor, e, "cold")
    for wrong in (small("navy", "PNG"), "not base 64", "A" * 200_004):
        assert look(visitor, e, _0=wrong).status_code == 422
    assert refused(look(visitor, e, _200=small("navy"))) == (422, "image_missing")
    assert len(claude.asked) == 1


def test_images_made_from_a_photo_are_shown_to_claude_only_once_allowed(member, picture):
    photo = member.post("/api/photos", files={"file": ("a.jpg", picture())}).json()["id"]
    _, e = begin(member, origin="photo", photos=[photo])
    look_for(member, e, "cold")
    at = next(i for i, x in enumerate(e["generation"]["images"]) if "photo" in x["formula"])
    assert refused(look(member, e, **{f"_{at}": small("navy")})) == (409, "photo_unseen")
    assert len(claude.asked) == 1
    member.patch(f"/api/evolutions/{e['id']}", json={"photo_seen": True})
    assert look(member, e, **{f"_{at}": small("navy")}).json() == {str(at): {"Cold": 1.0}}


def test_looking_has_a_limit_of_its_own(visitor, e, words, monkeypatch):  # noqa: F811
    monkeypatch.setattr(words, "looks_a_day", 1)
    monkeypatch.setattr(words, "words_a_day", 2)
    look_for(visitor, e, "cold")
    assert look(visitor, e, _0=small("navy")).status_code == 200
    assert refused(look(visitor, e, _0=small("navy"))) == (429, "eye_limit")
    assert look_for(visitor, e, "calm").status_code == 200
    assert refused(look_for(visitor, e, "calm and cold")) == (429, "words_limit")


def test_the_reason_an_image_was_not_wanted_is_kept(visitor, e):
    e2 = breed(visitor, e["generation"], e["generation"]["images"][:1])
    path = f"/api/generations/{e2['generation']['id']}/shown"
    images = visitor.put(path, json={"shown": [0, 1], "aside": {"2": "not:Warm", "3": "flat"}}).json()["images"]
    assert [i["fault"] for i in images[:4]] == [None, None, "not:Warm", "flat"]
    assert visitor.put(path, json={"shown": [0], "aside": {"2": "Warm"}}).status_code == 422


def test_nobody_reads_or_changes_what_someone_else_looks_for(visitor, member, e):
    look_for(visitor, e, "cold")
    assert refused(look_for(member, e, "calm")) == (404, "evolution_missing")
    assert refused(look(member, e, _0=small("navy"))) == (404, "evolution_missing")


def test_everyone_together_has_a_limit_too(visitor, member, e, words, monkeypatch):  # noqa: F811
    from app.db import engine
    from sqlalchemy import text

    with engine.begin() as db:
        db.execute(text("delete from spent"))
    look_for(visitor, e, "cold")
    with engine.connect() as db:
        spent = db.scalar(text("select sum(dollars) from spent"))
    assert spent == pytest.approx((20 * 0.1 + 3000 * 0.01 + 900 * 0.5) / 1_000_000)
    monkeypatch.setattr(words, "claude_a_day", spent)
    assert refused(member.post("/api/words", json={"text": "coral"})) == (429, "claude_limit")
    assert refused(look_for(visitor, e, "calm")) == (429, "claude_limit")
    assert refused(look(visitor, e, _0=small("navy"))) == (429, "eye_limit")
