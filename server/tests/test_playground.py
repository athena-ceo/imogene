# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The gene library, and a formula written step by step."""

import pytest

from imogene_genome import SAMPLES, read

CORAL = "(image (form (ridge (shell 4.957 10.686 1))) (light (relief form 0.35 0.736)) (colour (palette form teal coral linen)))"
SEEN = "(image (form (tone photo)) (light 0.9) (colour (look photo)))"


def say(browser, text, **more):
    r = browser.put("/api/playground", json={"text": text, **more})
    assert r.status_code == 200, r.text
    return r.json()


def look(browser):
    return browser.get("/api/playground").json()


def test_the_library_shows_every_gene_where_it_is(visitor):
    families = visitor.get("/api/playground/genes").json()
    genes = [g for f in families for g in f["genes"]]
    assert [g["gene"] for g in genes] == list(SAMPLES)
    for g in genes:
        start, end = g["places"][g["path"]]
        assert g["formula"][start:end].strip("(").split()[0].strip(")") == g["gene"]
    assert not visitor.cookies


def test_looking_saves_nothing_and_there_is_something_to_look_at(visitor):
    d = look(visitor)
    assert d["reading"]["tree"][0] == "image" and not d["undo"] and not d["mistake"]
    assert not visitor.cookies


def test_what_is_written_is_there_on_return_even_when_it_cannot_be_read(visitor):
    first = look(visitor)["text"]
    d = say(visitor, CORAL)
    assert d["reading"]["formula"] == CORAL and d["undo"]
    wrong = say(visitor, CORAL.replace("ridge", "rigde"))
    m = wrong["mistake"]
    assert wrong["reading"] is None
    assert (m["mistake"], m["nearest"], wrong["text"][slice(*m["at"])]) == ("no_function", "ridge", "rigde")
    assert look(visitor) == wrong
    # and one can go back all the way, to what was there first
    assert visitor.post("/api/playground/undo").json() == d
    back = visitor.post("/api/playground/undo").json()
    assert back["text"] == first and not back["undo"]
    assert visitor.post("/api/playground/undo").json() == back


def test_changes_that_go_on_from_the_last_are_one_step(visitor):
    say(visitor, CORAL)
    for v in ("2", "3", "4"):
        say(visitor, CORAL.replace("4.957", v), step=v == "2")
    assert "shell 4 " in look(visitor)["text"]
    assert visitor.post("/api/playground/undo").json()["text"] == CORAL


def test_only_the_last_steps_are_kept(visitor, monkeypatch):
    from app import playground

    monkeypatch.setattr(playground, "STEPS", 3)
    for v in range(2, 8):
        say(visitor, CORAL.replace("4.957", f"{v / 2}"))
    back = [visitor.post("/api/playground/undo").json() for _ in range(2)]
    assert [d["text"] for d in back] == [CORAL.replace("4.957", v) for v in ("3.0", "2.5")]
    assert [d["undo"] for d in back] == [True, False]


def test_what_fits_is_offered(visitor):
    for around in (False, True):
        r = visitor.post("/api/playground/offers", json={"text": CORAL, "path": "0.0", "around": around}).json()["genes"]
        assert len(r) > 8 and all(read(o["formula"]) for o in r)
        assert all(("(shell 4.957 10.686 1)" in o["formula"]) for o in r) if around else "noise" in [o["gene"] for o in r]


@pytest.mark.parametrize("text, path, status", [("(image", "0.0", 422), (CORAL, "0.7", 422), (CORAL, "x", 422)])
def test_a_place_that_is_not_there_is_refused(visitor, text, path, status):
    assert visitor.post("/api/playground/offers", json={"text": text, "path": path}).status_code == status


def test_it_is_private(browser):
    one, other = browser(), browser()
    say(one, CORAL)
    assert look(other)["text"] != CORAL
    assert other.post("/api/playground/undo").status_code == 401


def test_what_a_visitor_wrote_comes_with_them(browser, member):
    guest = browser()
    say(guest, SEEN)
    assert guest.post("/api/account/sign-in", json={"email": member.email, "password": "correct horse"}).status_code == 200
    assert look(guest)["text"] == SEEN


def test_an_image_written_here_is_kept_but_not_yet_in_the_garden(member, picture):
    photo = member.post("/api/photos", files={"file": ("a.jpg", picture())}).json()["id"]
    say(member, SEEN, photos=[photo, None])
    made = member.post("/api/playground/keep").json()["image"]
    kept = member.put("/api/kept", json={"image": made, "name": "Mine"}).json()
    assert kept["formula"] == SEEN and kept["photos"] == [photo, None]
    assert member.get("/api/evolutions").json() == []
    # an image can be taken up again, with its photo, and what is made of it descends from it
    d = member.post(f"/api/playground/images/{made}").json()
    assert (d["text"], d["photos"], d["image"]) == (SEEN, [photo, None], made)
    say(member, SEEN.replace("(look photo)", "(mono (look photo) 0.5)"), photos=[photo, None], image=made)
    after = member.post("/api/playground/keep").json()["image"]
    family = member.get(f"/api/images/{after}/family").json()
    assert [i["id"] for i in family["images"]] == [after, made]
    # nothing was bred from it, so no page leads to an evolution of its own
    assert not family["grows"]
    assert member.get(f"/api/evolutions/{family['images'][0]['evolution']}").status_code == 404


def test_an_evolution_from_a_formula_remembers_the_image_it_came_from(member):
    say(member, CORAL)
    made = member.post("/api/playground/keep").json()["image"]
    what = {"origin": "formula", "formula": CORAL.replace("ridge", "sin"), "image": made}
    seed = member.post("/api/first", json=what).json()["seed"]
    e = member.post("/api/evolutions", json={**what, "seed": seed, "shown": list(range(12))}).json()
    child = e["generation"]["images"][0]
    family = member.get(f"/api/images/{child['id']}/family").json()
    assert family["grows"]
    line = [i["id"] for i in family["images"]]
    assert line[-1] == made and len(line) == 3


def test_nobody_elses_photo_or_image(browser, member, picture):
    photo = member.post("/api/photos", files={"file": ("a.jpg", picture())}).json()["id"]
    say(member, CORAL)
    made = member.post("/api/playground/keep").json()["image"]
    other = browser()
    assert other.put("/api/playground", json={"text": SEEN, "photos": [photo, None]}).status_code == 404
    assert other.put("/api/playground", json={"text": SEEN, "image": made}).status_code == 404
    say(other, SEEN)
    assert other.post(f"/api/playground/images/{made}").status_code == 404
