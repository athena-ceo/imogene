# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import socket
import threading
import time

import claude
import pytest
import uvicorn
from claude import CORAL, SHELL, VEINS
from fastapi import FastAPI
from test_evolutions import begin, breed, show

from imogene_genome import COLOURS, GENES, read


@pytest.fixture(scope="module")
def address():
    app = FastAPI()
    app.include_router(claude.router)
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    server = uvicorn.Server(uvicorn.Config(app, port=port, log_level="error"))
    threading.Thread(target=server.run, daemon=True).start()
    until = time.monotonic() + 10
    while not server.started:
        assert time.monotonic() < until, "The stand-in for Claude did not start"
        time.sleep(0.02)
    yield f"http://127.0.0.1:{port}"
    server.should_exit = True


@pytest.fixture(autouse=True)
def words(app, address, monkeypatch):
    from app.settings import settings

    monkeypatch.setenv("ANTHROPIC_BASE_URL", address)
    monkeypatch.setattr(settings, "anthropic_api_key", "test")
    claude.asked.clear()
    return settings


def describe(browser, text="bronze coral at dusk"):
    r = browser.post("/api/words", json={"text": text})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def refused(r):
    return r.status_code, r.json()["detail"]["code"]


def test_claude_knows_every_gene_and_its_examples_can_be_read():
    from app.words import EXAMPLES, _language
    from imogene_genome import read

    assert all(read(f) for formulas in EXAMPLES.values() for f in formulas)
    assert "growth, diffusion, stripes, reef, which are slow" in _language() and "(seeds <" in _language()


def test_a_description_becomes_first_images_and_an_evolution(visitor):
    first, e = begin(visitor, origin="words", asking=describe(visitor))
    formulas = [i["formula"] for i in first["images"]]
    assert formulas[:3] == [CORAL, VEINS, SHELL]  # what cannot be read, needs a photo or comes twice is left out
    assert len(formulas) == len(set(formulas)) == 30
    g = e["generation"]
    assert [i["formula"] for i in g["images"]] == formulas and g["place"] == 0 and not any(i["parents"] for i in g["images"])
    assert e["origin"] == "words"
    assert len(breed(visitor, g, g["images"][:2])["generation"]["images"]) == 30


def test_others_grow_from_the_same_words_without_asking_again(visitor):
    asking = describe(visitor)
    first, e = begin(visitor, origin="words", asking=asking)
    thrown = visitor.post("/api/first", json={"origin": "words", "asking": asking}).json()
    assert [i["formula"] for i in thrown["images"]] != [i["formula"] for i in first["images"]]
    seen = {i["formula"] for i in e["generation"]["images"]}
    again = visitor.post(f"/api/generations/{e['generation']['id']}/again").json()["generation"]["images"]
    more = visitor.post(f"/api/generations/{e['generation']['id']}/more").json()["images"][30:]
    genes = {n for f in (CORAL, VEINS, SHELL) for n in ("reef", "veins", "shell") if n in f}
    for grown in (again, more):
        assert len(grown) > 15 and not seen & {i["formula"] for i in grown}
        assert sum(any(n in i["formula"] for n in genes) for i in grown) > len(grown) * 0.7
    assert len(claude.asked) == 1


def test_claude_is_told_every_gene_and_colour_but_photos(visitor):
    describe(visitor, "  un récif de corail  ")
    body = claude.asked[0]
    told = body["system"][0]
    assert told["cache_control"] and body["messages"][0]["content"] == "<description>\nun récif de corail\n</description>"
    lines = told["text"].splitlines()
    for name in GENES:
        assert any(x.startswith((f"({name} ", f"{name} ->")) for x in lines) == (name not in ("photo", "photo2")), name
    assert all(name in told["text"] for name in COLOURS)


def test_every_example_given_to_claude_can_be_read():
    from app.words import EXAMPLES

    assert all(read(f) for formulas in EXAMPLES.values() for f in formulas)


@pytest.mark.parametrize("text,answer", [("a breakdown", (503, "words_unavailable")), ("nonsense", (422, "words_empty")),
    ("forbidden", (422, "words_empty")), ("   ", (422, "words_missing"))])  # fmt: skip
def test_when_nothing_comes_of_it(visitor, text, answer):
    assert refused(visitor.post("/api/words", json={"text": text})) == answer


def test_without_a_key_words_are_not_offered(visitor, words, monkeypatch):
    assert visitor.get("/api/account").json()["words"]
    monkeypatch.setattr(words, "anthropic_api_key", "")
    assert not visitor.get("/api/account").json()["words"]
    assert refused(visitor.post("/api/words", json={"text": "coral"})) == (503, "words_unavailable")


def test_each_person_has_so_many_requests_a_day(visitor, browser, words, monkeypatch):
    from app.db import engine
    from sqlalchemy import text

    monkeypatch.setattr(words, "words_a_day", 2)
    describe(visitor)
    visitor.post("/api/words", json={"text": "a breakdown"})  # a request that fails counts too
    assert refused(visitor.post("/api/words", json={"text": "coral"})) == (429, "words_limit")
    describe(browser())
    with engine.begin() as db:
        db.execute(text("update asking set created = created - interval '25 hours'"))
    describe(visitor)


def test_words_belong_to_who_said_them(visitor, member):
    asking = describe(visitor)
    begin(visitor, origin="words", asking=asking)
    for body in ({"asking": asking}, {}):
        assert refused(member.post("/api/first", json={"origin": "words", **body})) == (404, "words_missing")
    # signing in brings them along
    visitor.post("/api/account/sign-in", json={"email": member.email, "password": "correct horse"})
    assert visitor.post("/api/first", json={"origin": "words", "asking": asking}).status_code == 200


def change(browser, generation, places=(0,), text="more blue", keep=(), **more):
    images = [generation["images"][p] for p in places]
    r = browser.post("/api/words", json={"text": text, "images": [i["id"] for i in images], "keep": list(keep)})
    assert r.status_code == 201, r.text
    return images, breed(browser, generation, images, keep=list(keep), asking=r.json()["id"], **more)


def test_images_are_changed_in_words(visitor):
    _, e = begin(visitor, origin="words", asking=describe(visitor))
    parents, e2 = change(visitor, e["generation"], (1, 2))
    images = e2["generation"]["images"]
    asked = claude.asked[-1]["messages"][0]["content"]
    assert all(p["formula"] in asked for p in parents) and "<change>\nmore blue\n</change>" in asked and "photo" not in asked
    assert images[0]["formula"] == CORAL and "steelblue" in images[1]["formula"]  # a parent given back is not a change
    assert len(images) == 30 and all(i["parents"] == [p["id"] for p in parents] for i in images)
    # the next generation is bred as usual
    show(visitor, e2["generation"])
    assert len(breed(visitor, e2["generation"], images[:1])["generation"]["images"]) == 30


def test_a_change_keeps_what_was_to_be_kept(visitor):
    _, e = begin(visitor, origin="words", asking=describe(visitor))
    _, e2 = change(visitor, e["generation"], (1,), keep=["form"])
    assert "Copy the form part" in claude.asked[-1]["messages"][0]["content"]
    assert e2["generation"]["images"] and all(i["formula"].startswith("(image (form (veins 2.4 88))") for i in e2["generation"]["images"])


def test_a_photo_filter_stays_one_when_it_is_changed(member, picture):
    photo = member.post("/api/photos", files={"file": ("a.jpg", picture())}).json()["id"]
    _, e = begin(member, origin="photo", photos=[photo])
    at = next(n for n, i in enumerate(e["generation"]["images"]) if "photo" in i["formula"].split("(light")[0] and i["shown"] is not None)
    _, e2 = change(member, e["generation"], (at,))
    told = claude.asked[-1]["messages"][0]["content"]
    assert "photo -> picture" in told and "photo2 ->" not in told
    assert any("photo" in i["formula"] for i in e2["generation"]["images"])


def test_nobody_changes_what_belongs_to_someone_else(visitor, member):
    _, e = begin(visitor, origin="chance")
    image = e["generation"]["images"][0]["id"]
    assert refused(member.post("/api/words", json={"text": "blue", "images": [image]})) == (404, "image_missing")
    _, other = begin(member, origin="chance")
    body = {"chosen": [other["generation"]["images"][0]["id"]], "asking": describe(visitor)}
    assert refused(member.post(f"/api/generations/{other['generation']['id']}/breed", json=body)) == (404, "words_missing")
    assert len(claude.asked) == 1


def test_words_change_a_moving_image_and_its_motion_is_inherited(visitor):
    _, e = begin(visitor, origin="words", asking=describe(visitor), moving=True)
    parent = e["generation"]["images"][0]
    r = visitor.post("/api/words", json={"text": "more blue", "images": [parent["id"]], "keep": ["form", "motion"]})
    assert r.status_code == 201, r.text
    asked = str(claude.asked[-1]["messages"])
    assert "(motion" not in asked and "Copy the form part" in asked and "motion part" not in asked
    images = breed(visitor, e["generation"], [parent], asking=r.json()["id"], keep=["form", "motion"])["generation"]["images"]
    assert len(images) > 20 and all(i["motion"] == parent["motion"] for i in images)
