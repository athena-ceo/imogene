# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import re
import pytest

from imogene_genome import CHARACTERS, read

CORAL = "(image (form (ridge (shell 4.957 10.686 1))) (light (relief form 0.35 0.736)) (colour (palette form teal coral linen)))"


def begin(browser, shown=range(12), aside=None, **what):
    first = browser.post("/api/first", json=what)
    assert first.status_code == 200, first.text
    first = first.json()
    made = browser.post("/api/evolutions", json={**what, "seed": first["seed"], "shown": list(shown), "aside": aside or {}})
    assert made.status_code == 201, made.text
    return first, made.json()


def breed(browser, generation, chosen, **how):
    r = browser.post(f"/api/generations/{generation['id']}/breed", json={"chosen": [i["id"] for i in chosen], **how})
    assert r.status_code == 201, r.text
    return r.json()


def show(browser, generation, places=range(12), aside=None):
    r = browser.put(f"/api/generations/{generation['id']}/shown", json={"shown": list(places), "aside": aside or {}})
    assert r.status_code == 200, r.text
    return r.json()


@pytest.mark.parametrize("character", CHARACTERS)
def test_what_was_seen_first_is_what_begins(visitor, character):
    first, e = begin(visitor, origin="chance", character=character, shown=[4, 2, 9], aside={3: "flat"})
    images = e["generation"]["images"]
    assert [i["formula"] for i in images] == [i["formula"] for i in first["images"]]
    assert {i["formula"]: i["shown"] for i in images if i["shown"] is not None} == {
        first["images"][p]["formula"]: k for k, p in enumerate([4, 2, 9])
    }
    assert images[3]["fault"] == "flat"
    assert e["generation"]["sorted"]


def test_looking_at_first_images_saves_nothing(visitor):
    visitor.post("/api/first", json={"origin": "chance"})
    assert not visitor.cookies
    assert visitor.get("/api/evolutions").json() == []


def test_a_generation_is_bred_and_can_be_left_and_reopened(visitor):
    _, e = begin(visitor, origin="chance")
    parents = e["generation"]["images"][:2]
    e2 = breed(visitor, e["generation"], parents, boldness=0.7)
    g = e2["generation"]
    assert not g["sorted"] and len(g["images"]) == 30 and g["parent"] == e["generation"]["id"]
    ids = {p["id"] for p in parents}
    assert all(i["parents"] and set(i["parents"]) <= ids and i["changes"] for i in g["images"])
    assert [s["place"] for s in e2["stem"]] == [0, 1]
    assert {c["formula"] for c in e2["stem"][0]["images"]} == {p["formula"] for p in parents}
    # left before the browser sorted it: whoever comes back finds the same candidates
    again = visitor.get(f"/api/evolutions/{e['id']}").json()
    assert again["generation"] == g
    assert show(visitor, g)["sorted"]


def test_going_back_makes_a_fork(visitor):
    _, e = begin(visitor, origin="chance")
    old = e["generation"]
    show(visitor, breed(visitor, old, old["images"][:1])["generation"])
    e = breed(visitor, old, old["images"][3:4])
    assert [s["parent"] for s in e["stem"]] == [None, old["id"], old["id"]]
    back = visitor.get(f"/api/evolutions/{e['id']}", params={"generation": old["id"]}).json()
    assert back["generation"]["id"] == old["id"]


@pytest.mark.parametrize("part", ["form", "light", "colour"])
def test_a_part_can_be_kept(visitor, part):
    _, e = begin(visitor, origin="chance")
    parent = e["generation"]["images"][0]
    kept = {"form": 0, "light": 1, "colour": 2}[part]
    for i in breed(visitor, e["generation"], [parent], keep=[part])["generation"]["images"]:
        assert read(i["formula"]).args[kept] == read(parent["formula"]).args[kept]


def test_more_candidates_until_there_are_enough(visitor):
    _, e = begin(visitor, origin="chance")
    g = breed(visitor, e["generation"], e["generation"]["images"][:1])["generation"]
    for _ in range(20):
        r = visitor.post(f"/api/generations/{g['id']}/more")
        if r.status_code == 409:
            break
        formulas = [i["formula"] for i in r.json()["images"]]
        assert len(formulas) > len(g["images"]) and len(set(formulas)) == len(formulas)
        g = r.json()
    assert r.json()["detail"]["code"] == "enough"


def test_a_formula_becomes_the_first_ancestor(visitor):
    first, e = begin(visitor, origin="formula", formula=CORAL)
    assert first["source"]["formula"] == CORAL
    assert [s["place"] for s in e["stem"]] == [0, 1]
    assert e["stem"][0]["images"][0]["formula"] == CORAL
    child = e["generation"]["images"][0]
    family = visitor.get(f"/api/images/{child['id']}/family").json()
    assert [i["formula"] for i in family["images"]] == [child["formula"], CORAL]


@pytest.mark.parametrize("formula", ["", "(", "(image)", "(nonsense 1)", "(" * 19_000, "(free (add here", "é"])
def test_a_wrong_formula_says_what_is_wrong(visitor, formula):
    r = visitor.post("/api/first", json={"origin": "formula", "formula": formula})
    assert r.status_code == 422
    assert r.json()["detail"]["code"] == "formula" and r.json()["detail"]["message"]


def test_descent_crosses_evolutions_and_survives_removal(member):
    _, e = begin(member, origin="chance")
    kept = e["generation"]["images"][5]
    assert member.put("/api/kept", json={"image": kept["id"], "name": " Low tide "}).json()["name"] == "Low tide"
    _, e2 = begin(member, origin="kept", image=kept["id"])
    assert member.delete(f"/api/evolutions/{e['id']}").status_code == 204
    assert member.get(f"/api/evolutions/{e['id']}").status_code == 404
    assert [x["id"] for x in member.get("/api/evolutions").json()] == [e2["id"]]
    child = e2["generation"]["images"][0]
    family = member.get(f"/api/images/{child['id']}/family").json()
    assert [i["id"] for i in family["images"]] == [child["id"], kept["id"]]
    assert len(family["siblings"]) == 11
    children = member.get(f"/api/images/{kept['id']}/family").json()["children"]
    assert [c["id"] for c in children] == [i["id"] for i in e2["generation"]["images"][:12]]


def test_keeping_needs_an_account_and_opening_one_loses_nothing(visitor):
    _, e = begin(visitor, origin="chance")
    image = {"image": e["generation"]["images"][0]["id"], "name": "Whiskers"}
    r = visitor.put("/api/kept", json=image)
    assert (r.status_code, r.json()["detail"]["code"]) == (403, "account_needed")
    visitor.post("/api/account", json={"name": "Someone", "email": "keeper@example.com", "password": "correct horse"})
    assert visitor.put("/api/kept", json=image).status_code == 200
    renamed = visitor.put("/api/kept", json={**image, "name": "Riverbed"}).json()
    kept = visitor.get("/api/kept").json()
    assert [(k["name"], k["filter"]) for k in kept] == [("Riverbed", False)]
    assert [x["id"] for x in visitor.get("/api/evolutions").json()] == [e["id"]]
    assert visitor.delete(f"/api/kept/{renamed['kept']}").status_code == 204
    assert visitor.get("/api/kept").json() == []


def test_a_photo_evolution_uses_the_photo_and_a_kept_filter_goes_on(member, picture):
    photo = member.post("/api/photos", files={"file": picture()}).json()["id"]
    _, e = begin(member, origin="photo", photos=[photo])
    assert e["photos"] == [photo, None]
    g = breed(member, e["generation"], e["generation"]["images"][:2])["generation"]
    assert all("photo" in i["formula"] for i in e["generation"]["images"] + g["images"])
    kept = member.put("/api/kept", json={"image": e["generation"]["images"][0]["id"]}).json()
    assert kept["filter"] and kept["photos"] == [photo, None]
    _, e2 = begin(member, origin="kept", image=kept["id"])
    assert e2["photos"] == [photo, None]
    # the photo can go; the evolutions stay
    assert member.delete(f"/api/photos/{photo}").status_code == 204
    assert member.get(f"/api/evolutions/{e['id']}").json()["photos"] == [None, None]


def test_choices_are_recorded(member):
    from sqlalchemy import select

    from app.db import Sessions
    from app.models import Choice

    _, e = begin(member, origin="chance")
    a, b = e["generation"]["images"][:2]
    breed(member, e["generation"], [a, b])
    member.put("/api/kept", json={"image": a["id"]})
    with Sessions() as db:
        found = {(str(c.individual_id), c.kind) for c in db.scalars(select(Choice)) if str(c.individual_id) in (a["id"], b["id"])}
    assert found == {(a["id"], "bred"), (b["id"], "bred"), (a["id"], "kept")}


def test_names_and_checks_are_saved(member):
    _, e = begin(member, origin="chance")
    assert member.patch(f"/api/evolutions/{e['id']}", json={"name": "Reef", "checks_off": ["dark"]}).status_code == 204
    again = member.get(f"/api/evolutions/{e['id']}").json()
    assert (again["name"], again["checks_off"]) == ("Reef", ["dark"])


@pytest.mark.parametrize(
    "bad",
    [
        {"chosen": []},
        {"chosen": ["00000000-0000-0000-0000-000000000000"]},
        {"keep": ["form", "light", "colour"]},
        {"boldness": 2},
    ],
)
def test_impossible_breedings_are_refused(visitor, bad):
    _, e = begin(visitor, origin="chance")
    good = {"chosen": [e["generation"]["images"][0]["id"]]}
    assert visitor.post(f"/api/generations/{e['generation']['id']}/breed", json={**good, **bad}).status_code == 422


def test_an_image_set_aside_cannot_breed_until_it_is_put_back(visitor):
    _, e = begin(visitor, origin="chance", aside={20: "dark"})
    g = e["generation"]
    twenty = {"chosen": [g["images"][20]["id"]]}
    assert visitor.post(f"/api/generations/{g['id']}/breed", json=twenty).status_code == 422
    show(visitor, g, [20, 1])
    assert visitor.post(f"/api/generations/{g['id']}/breed", json=twenty).status_code == 201


def test_nobody_reaches_what_belongs_to_someone_else(member, browser, picture):
    photo = member.post("/api/photos", files={"file": picture()}).json()["id"]
    _, e = begin(member, origin="photo", photos=[photo])
    g, image = e["generation"], e["generation"]["images"][0]["id"]
    kept = member.put("/api/kept", json={"image": image}).json()["kept"]
    stranger, passer = browser(), browser()
    begin(stranger, origin="chance")
    stranger.post("/api/account", json={"name": "Someone", "email": "stranger@example.com", "password": "correct horse"})
    asks = [
        ("GET", f"/api/photos/{photo}", None),
        ("DELETE", f"/api/photos/{photo}", None),
        ("GET", f"/api/evolutions/{e['id']}", None),
        ("PATCH", f"/api/evolutions/{e['id']}", {"name": "x"}),
        ("DELETE", f"/api/evolutions/{e['id']}", None),
        ("POST", f"/api/generations/{g['id']}/breed", {"chosen": [image]}),
        ("POST", f"/api/generations/{g['id']}/more", None),
        ("PUT", f"/api/generations/{g['id']}/shown", {"shown": [1]}),
        ("GET", f"/api/images/{image}/family", None),
        ("PUT", "/api/kept", {"image": image}),
        ("DELETE", f"/api/kept/{kept}", None),
        ("POST", "/api/first", {"origin": "kept", "image": image}),
        ("POST", "/api/first", {"origin": "photo", "photos": [photo]}),
        ("POST", "/api/evolutions", {"origin": "chance", "photos": [photo], "seed": 1, "shown": []}),
    ]
    for method, path, body in asks:
        assert stranger.request(method, path, json=body).status_code == 404, (method, path)
        if path not in ("/api/first", "/api/evolutions"):
            assert passer.request(method, path, json=body).status_code == 401, (method, path)
    assert member.get(f"/api/evolutions/{e['id']}").json()["generation"] == g


def test_a_brood_is_read_in_few_questions(visitor):
    """However many images there are, the database is asked a fixed number of times."""
    from sqlalchemy import event

    from app.db import engine

    _, e = begin(visitor, origin="chance")
    g = breed(visitor, e["generation"], e["generation"]["images"][:3])["generation"]
    visitor.post(f"/api/generations/{g['id']}/more")
    asked = []
    event.listen(engine, "before_cursor_execute", lambda *a: asked.append(a[2]))
    visitor.get(f"/api/evolutions/{e['id']}")
    assert 0 < len(asked) <= 14, asked
    asked.clear()
    breed(visitor, e["generation"], e["generation"]["images"][:3])
    assert 0 < len(asked) <= 22, asked


def test_shells_drawn_before_they_had_arms_are_given_one(app, visitor):
    from pathlib import Path

    from alembic import command
    from alembic.config import Config
    from app.db import engine
    from sqlalchemy import text

    formula = "(image (form (max (shell 4.957 10.686 1) (shell 2 9 1))) (light 0.8) (colour (palette form navy teal linen)))"
    asked = {"origin": "formula", "formula": formula, "seed": 1, "shown": [], "aside": {}}
    evolution = visitor.post("/api/evolutions", json=asked).json()["id"]
    stored = text("select formula from individual where formula like '%(max (shell 4.957%'")
    config = Config(str(Path(__file__).parent.parent / "alembic.ini"))
    config.set_main_option("script_location", str(Path(__file__).parent.parent / "alembic"))
    command.downgrade(config, "0001")
    with engine.connect() as db:
        assert formula.replace(" 1)", ")") in db.scalars(stored).all()
    command.upgrade(config, "head")
    with engine.connect() as db:
        assert formula in db.scalars(stored).all()
    assert visitor.get(f"/api/evolutions/{evolution}").status_code == 200


def test_an_image_set_aside_can_be_put_back(visitor, browser):
    _, e = begin(visitor, origin="chance", shown=[4, 2], aside={3: "noisy", 5: "flat"})
    images = e["generation"]["images"]
    for n, place in enumerate([3, 5, 3]):  # the third time changes nothing
        g = visitor.post(f"/api/images/{images[place]['id']}/put-back").json()
        assert [g["images"][p]["shown"] for p in (4, 2, 3, 5)] == [0, 1, 2, 3 if n else None]
        assert g["images"][3]["fault"] is None and g["images"][5]["fault"] == (None if n else "flat")
    # it can be bred from like any other
    breed(visitor, g, [images[3]])
    assert browser().post(f"/api/images/{images[3]['id']}/put-back").status_code == 401


def test_nobody_puts_back_an_image_of_someone_else(member, visitor):
    _, e = begin(member, origin="chance", shown=[0])
    begin(visitor, origin="chance")
    assert visitor.post(f"/api/images/{e['generation']['images'][1]['id']}/put-back").status_code == 404


def test_a_pool_may_hold_more_than_twelve(visitor):
    _, e = begin(visitor, origin="chance")
    for i in e["generation"]["images"][12:15]:
        g = visitor.post(f"/api/images/{i['id']}/put-back").json()
    shown = [i for i in g["images"] if i["shown"] is not None]
    assert len(shown) == 15
    breed(visitor, g, shown)


def test_the_garden_shows_every_generation_of_every_evolution(visitor):
    _, a = begin(visitor, origin="chance")
    grown = breed(visitor, a["generation"], a["generation"]["images"][2:4])
    show(visitor, grown["generation"])
    # a fork: back to the first generation, and another way
    breed(visitor, a["generation"], a["generation"]["images"][5:6])
    _, b = begin(visitor, origin="chance", shown=[7])
    assert visitor.patch(f"/api/evolutions/{a['id']}", json={"name": "  Low tide "}).status_code == 204
    garden = visitor.get("/api/evolutions").json()
    assert [(x["id"], x["name"], len(x["stem"])) for x in garden] == [(b["id"], "", 1), (a["id"], "Low tide", 3)]
    stem = garden[1]["stem"]
    assert [s["parent"] for s in stem] == [None, a["generation"]["id"], a["generation"]["id"]]
    assert stem[0]["images"][0]["formula"] == a["generation"]["images"][2]["formula"]
    assert len(stem[1]["images"]) == 1 and stem[2]["images"] == []  # nobody has seen the last one yet
    assert garden[0]["stem"][0]["images"][0]["formula"] == b["generation"]["images"][7]["formula"]


def test_an_evolution_grows_from_two_photos_and_goes_on_without_the_second(member, picture):
    pair = [member.post("/api/photos", files={"file": picture(60 + n, 40)}).json()["id"] for n in range(2)]
    first, e = begin(member, origin="photo", photos=pair)
    assert e["photos"] == pair
    assert all({"photo", "photo2"} <= set(re.findall(r"\w+", i["formula"])) for i in first["images"])
    image = e["generation"]["images"][0]["id"]
    assert member.get(f"/api/images/{image}/family").json()["photos"] == pair
    member.delete(f"/api/photos/{pair[1]}")
    assert member.get("/api/evolutions").json()[0]["photos"] == [pair[0], None]
    bred = member.post(f"/api/generations/{e['generation']['id']}/breed", json={"chosen": [image]})
    assert bred.status_code == 201
    assert all("photo" in i["formula"] for i in bred.json()["generation"]["images"])
    three = member.post("/api/first", json={"origin": "photo", "photos": [pair[0]] * 3})
    assert three.status_code == 422


@pytest.mark.parametrize("how", [{"origin": "chance"}, {"origin": "photo"}, {"origin": "formula", "formula": CORAL}])
def test_other_images_are_grown_in_place_of_these(visitor, how):
    _, e = begin(visitor, **how)
    first = e["generation"]
    ask = lambda g: visitor.post(f"/api/generations/{g['id']}/again").json()
    other = ask(first)["generation"]
    assert other["parent"] == first["parent"] and not other["sorted"]
    assert not {i["formula"] for i in other["images"]} & {i["formula"] for i in first["images"]}
    # and again further on: from the same parents, beside the ones that did not please
    other = show(visitor, other)
    bred = breed(visitor, other, other["images"][:2], keep=["form"], boldness=0.1)["generation"]
    again = ask(bred)
    assert [s["parent"] for s in again["stem"]][-2:] == [other["id"]] * 2
    family = visitor.get(f"/api/images/{again['generation']['images'][0]['id']}/family").json()["images"]
    assert {i["id"] for i in family} & {i["id"] for i in other["images"][:2]}


def test_more_grow_from_a_photo_since_some_will_have_lost_it(visitor):
    grown = lambda **how: len(visitor.post("/api/first", json=how).json()["images"])
    assert grown(origin="photo") == 2 * grown(origin="chance")


def test_two_kept_images_have_young_together_which_know_both(member):
    a, b = (begin(member, origin="chance")[1]["generation"]["images"][0] for _ in range(2))
    first, made = begin(member, shown=range(6), origin="kept", image=a["id"], mate=b["id"])
    assert first["source"]["formula"] == a["formula"]
    images = made["generation"]["images"]
    assert {p for i in images for p in i["parents"]} == {a["id"], b["id"]}
    assert any(set(i["parents"]) == {a["id"], b["id"]} for i in images)
    assert [i["formula"] for i in first["images"]] == [i["formula"] for i in images]


def test_nobody_crosses_an_image_with_someone_elses(member, browser):
    mine, theirs = (begin(b, origin="chance")[1]["generation"]["images"][0]["id"] for b in (member, browser()))
    r = member.post("/api/first", json={"origin": "kept", "image": mine, "mate": theirs})
    assert r.status_code == 404 and r.json()["detail"]["code"] == "image_missing"


def test_an_image_of_imogenes_becomes_ones_own(browser, member):
    formula = "(image (form (ridge (shell 5 10.5 1))) (light (relief form 0.35 0.75)) (colour (palette form rebeccapurple teal white)))"
    image = member.post("/api/images", json={"formula": formula}).json()["image"]
    assert member.get("/api/kept").json() == [] and member.get("/api/evolutions").json() == []  # nothing shows until it is asked for
    assert member.put("/api/kept", json={"image": image, "name": "Teal"}).json()["name"] == "Teal"
    assert member.post("/api/images", json={"formula": "(nothing"}).json()["detail"]["code"] == "formula"
    assert browser().post("/api/images", json={"formula": formula}).status_code == 401
