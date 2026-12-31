# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The warm pond: what gets in, by itself or by hand, and what becomes of it."""

import pytest
from test_evolutions import begin, breed

from imogene_genome import read
from imogene_genome.language import outline
from imogene_genome.pond import kinds, part

SILK = "(at (cells 3 4) (warp here (noise 1.2 3) (noise 1.2 5)))"
LACE = "(max (veins 3 4) (seeds 9 137 0.2))"


def image(form, colours="maroon coral antiquewhite"):
    return f"(image (form {form}) (light 0.9) (colour (palette form {colours})))"


def grow(b, form, keep=True):
    """An image of one's own, in an evolution of its own, that is kept or bred from."""
    _, e = begin(b, origin="formula", formula=image(form), shown=[])
    root = e["stem"][0]["id"]
    g = b.get(f"/api/evolutions/{e['id']}", params={"generation": root}).json()["generation"]
    one = g["images"][0]
    if keep:
        assert b.put("/api/kept", json={"image": one["id"], "name": "Moth"}).status_code == 200
    return one


def pond(b):
    return b.get("/api/pond").json()


def stirring(b):
    return b.get("/api/pond/stirring").json()


def drop(b, *formulas):
    r = b.post("/api/pond/stirring", json={"formulas": list(formulas)})
    assert r.status_code == 200, r.text
    return r.json()


def put_in(b, form, path="0.0", **more):
    return b.post("/api/pond", json={"text": image(form), "path": path, **more})


def test_nobody_yet_has_an_empty_pond(visitor):
    assert pond(visitor) == [] and stirring(visitor) == {"room": 0, "proposed": []}
    assert not visitor.cookies


def test_what_comes_back_in_several_evolutions_is_popular_and_drops_in(member):
    for form in (SILK, f"(max {SILK} (seeds 9 137 0.2))", f"(add (veins 3 4) {SILK})"):
        last = grow(member, form)
    s = stirring(member)
    assert s["room"] == 6
    top = s["proposed"][0]
    assert top["popular"] and top["formula"] == SILK and top["image"]["tree"][0] == "image"
    [one] = drop(member, SILK, "(noise 1 2)", image(SILK))  # only what was proposed gets in
    assert (one["why"], one["images"], one["evolutions"], one["living"], one["fresh"]) == ("popular", 3, 3, 3, True)
    assert one["origin"] == last["id"] and one["name"] == "Moth" and one["hosts"][0]["id"] == last["id"]
    # nothing more until another image is chosen, and then no more than two
    assert stirring(member) == {"room": 0, "proposed": []}
    grow(member, LACE)
    s = stirring(member)
    assert s["room"] == 2 and SILK not in [p["formula"] for p in s["proposed"]]
    again = drop(member, SILK, LACE)
    assert [(p["formula"], p["why"], p["fresh"]) for p in again] == [(SILK, "popular", False), (LACE, "interesting", True)]


def test_what_was_only_bred_from_must_be_popular(member):
    grow(member, LACE, keep=False)
    assert stirring(member)["proposed"] == []


def test_a_part_put_in_by_hand(member):
    one = grow(member, LACE)
    r = put_in(member, f"(add {SILK} (noise 1 2))", "0.0.0", image=one["id"])
    assert r.status_code == 201
    [s] = pond(member)
    assert (s["id"], s["formula"], s["why"], s["origin"], s["fresh"], s["living"]) == (r.json()["symbiont"], SILK, "hand", one["id"], False, 0)
    # the same one twice is one
    assert put_in(member, SILK).json() == r.json()


@pytest.mark.parametrize(("form", "path"), [("(tone photo)", "0.0"), (SILK, "1.0"), (SILK, "2.0"), (SILK, "0.7")])
def test_what_cannot_live_alone_stays_out(member, form, path):
    r = put_in(member, form, path)
    assert (r.status_code, r.json()["detail"]["code"]) == (422, "not_alone")


def test_the_playground_says_what_can_live_alone(visitor):
    says = lambda path: visitor.post("/api/playground/offers", json={"text": image(SILK), "path": path}).json()["alone"]
    assert says("0.0") and not says("1.0") and not says("0.0.0.0")


def test_a_full_pond_lets_go_of_what_nobody_uses_but_not_of_what_was_put_in(member, monkeypatch):
    from app import pond as p

    monkeypatch.setattr(p, "ROOM", 2)
    put_in(member, "(ridge (seeds 9 137 0.2))")
    one = grow(member, LACE)
    drop(member, LACE)
    kept = next(k["kept"] for k in member.get("/api/kept").json() if k["id"] == one["id"])
    grow(member, SILK)
    after = [s["formula"] for s in drop(member, SILK)]
    assert after == ["(ridge (seeds 9 137 0.2))", SILK]
    assert member.delete(f"/api/kept/{kept}").status_code == 204
    # what sank does not come back by itself
    grow(member, f"(add {LACE} (noise 1 2))")
    assert LACE not in [x["formula"] for x in stirring(member)["proposed"]]


def test_an_image_takes_one_in_and_stays_as_it_was(member):
    put_in(member, SILK)
    [s] = pond(member)
    host = grow(member, "(add (veins 3 4) (noise 1 2))")
    tried = member.post(f"/api/pond/{s['id']}/settle", json={"image": host["id"]}).json()
    assert outline(part(SILK)) in kinds(tried["formula"])
    # its light and its colours are its own
    assert read(tried["formula"]).args[1:] == read(host["formula"]).args[1:]
    others = {member.post(f"/api/pond/{s['id']}/settle", json={"image": host["id"], "seed": k}).json()["formula"] for k in range(8)}
    assert len(others) > 1
    new = member.post(f"/api/pond/{s['id']}/settled", json={"image": host["id"], "seed": tried["seed"]})
    assert new.status_code == 201
    family = member.get(f"/api/images/{new.json()['image']}/family").json()["images"]
    assert family[0]["formula"] == tried["formula"] and family[0]["parents"] == [host["id"]]
    assert [c["what"] for c in family[0]["changes"]] == ["settled"] and family[1]["formula"] == host["formula"]
    # it is one of its hosts once it is kept
    assert pond(member)[0]["living"] == 0
    member.put("/api/kept", json={"image": new.json()["image"]})
    assert pond(member)[0]["living"] == 1


def test_an_image_without_a_form_has_no_room_for_one(member):
    put_in(member, SILK)
    [s] = pond(member)
    _, e = begin(member, origin="formula", formula="(free teal)", shown=[])
    host = member.get(f"/api/evolutions/{e['id']}", params={"generation": e["stem"][0]["id"]}).json()["generation"]["images"][0]
    r = member.post(f"/api/pond/{s['id']}/settle", json={"image": host["id"]})
    assert (r.status_code, r.json()["detail"]["code"]) == (409, "unsettled")


def test_the_line_shows_what_it_was(member):
    young = grow(member, SILK.replace("3 4", "5 4"))
    member.put("/api/playground", json={"text": image(SILK), "image": young["id"]})
    new = member.post("/api/playground/keep").json()["image"]
    member.put("/api/kept", json={"image": new, "name": ""})
    [s] = drop(member, SILK)
    line = member.get(f"/api/pond/{s['id']}/line").json()
    assert len(line) == 2 and "(cells 5 4)" in line[0]["formula"] and line[1]["formula"] == s["image"]["formula"]


def test_taken_out_is_out_and_nobody_else_reaches_it(member, browser):
    put_in(member, SILK)
    [s] = pond(member)
    other = browser()
    other.post("/api/pond", json={"text": image(LACE), "path": "0.0"})
    assert len(pond(other)) == 1
    host = grow(member, LACE)
    for r in (
        other.get(f"/api/pond/{s['id']}/line"),
        other.delete(f"/api/pond/{s['id']}"),
        other.post(f"/api/pond/{s['id']}/settle", json={"image": host["id"]}),
        other.post(f"/api/pond/{pond(other)[0]['id']}/settle", json={"image": host["id"]}),
    ):
        assert r.status_code == 404
    assert member.delete(f"/api/pond/{s['id']}").status_code == 204
    assert pond(member) == [] and member.delete(f"/api/pond/{s['id']}").status_code == 404


def count(images, form=SILK):
    kind = outline(part(form))
    return sum(kind in kinds(i["formula"]) for i in images)


def test_new_evolutions_take_some_in_as_often_as_asked(member):
    put_in(member, SILK)
    seen = {how: [member.post("/api/first", json={"origin": "chance", "seed": s, "pond": how}).json() for s in range(4)] for how in ("none", "few", "many")}
    none, few, many = (sum(count(f["images"]) for f in seen[how]) for how in seen)
    assert 0 == none < few < many
    assert member.post("/api/first", json={"origin": "chance", "seed": 1}).json()["images"] == seen["few"][1]["images"]


def test_what_was_shown_begins_even_when_the_pond_has_changed(member):
    put_in(member, SILK)
    asked = {"origin": "chance", "pond": "many"}
    first = member.post("/api/first", json=asked).json()
    assert first["symbionts"] == [pond(member)[0]["id"]] and count(first["images"])
    member.delete(f"/api/pond/{first['symbionts'][0]}")
    put_in(member, LACE)
    e = member.post("/api/evolutions", json={**asked, "seed": first["seed"], "symbionts": first["symbionts"], "shown": [0, 1]}).json()
    assert [i["formula"] for i in e["generation"]["images"]] == [i["formula"] for i in first["images"]]
    # and its children meet what is there now
    met = sum(count(breed(member, e["generation"], e["generation"]["images"][:1])["generation"]["images"], LACE) for _ in range(3))
    assert met


def test_images_of_a_photo_meet_nothing(member, picture):
    put_in(member, SILK)
    photo = member.post("/api/photos", files={"file": ("a.jpg", picture(), "image/jpeg")}).json()["id"]
    first, e = begin(member, origin="photo", photos=[photo], pond="many")
    assert not count(first["images"])
    assert not count(breed(member, e["generation"], e["generation"]["images"][:2])["generation"]["images"])


def test_what_a_visitor_put_in_comes_with_them(browser, member):
    guest = browser()
    assert put_in(guest, SILK).status_code == 201
    guest.post("/api/account/sign-in", json={"email": member.email, "password": "correct horse"})
    assert [s["formula"] for s in pond(member)] == [SILK]


# ---- body shapes and behaviours

HUMPS = "(add 0.4 (mul 1.2 (wave (mul along 3))))"
SAFE = "(if (> danger 0.1) hurt tired)"


def put_living(b, formula, urge="", **more):
    return b.post("/api/pond/living", json={"formula": formula, "urge": urge, **more})


def spread(b, *found, **more):
    return b.post("/api/pond/island", json={"found": [{"urge": u, "formula": f, "animals": n, "families": 2} for f, u, n in found], **more})


def test_a_body_shape_and_a_behaviour_are_put_in_by_hand(member):
    pip = member.post("/api/creatures", json={"genes": {"pace": 1}, "name": "Pip", "skin": {"own": "coral"}}).json()["id"]
    assert put_living(member, HUMPS, creature=pip).status_code == 201
    behaviour = put_living(member, SAFE, "rest").json()
    shape, tired = pond(member)
    assert (shape["sort"], shape["urge"], shape["formula"], shape["creature"], shape["name"]) == ("shape", "", HUMPS, pip, "Pip")
    assert (tired["sort"], tired["urge"], tired["why"], tired["fresh"], tired["creature"], tired["living"]) == ("behaviour", "rest", "hand", False, None, 0)
    assert "(bands" in shape["image"]["formula"] and tired["image"]["formula"].count("(if") == 1
    assert put_living(member, SAFE, "rest").json() == behaviour and len(pond(member)) == 2
    # the same words for another urge are another behaviour
    assert put_living(member, SAFE, "eat").json() != behaviour
    assert len(member.get(f"/api/pond/{shape['id']}/line").json()) == 1


@pytest.mark.parametrize(("formula", "urge", "code"), [("(add along", "", "formula"), ("tired", "", "formula"), ("along", "rest", "formula"), (SILK, "", "formula")])
def test_what_no_body_or_mind_could_carry_stays_out(member, formula, urge, code):
    r = put_living(member, formula, urge)
    assert (r.status_code, r.json()["detail"]["code"]) == (422, code)


def test_nobody_puts_one_in_from_the_creature_of_someone_else(member, browser):
    pip = member.post("/api/creatures", json={"genes": {}, "name": "Pip", "skin": {"own": "coral"}}).json()["id"]
    assert put_living(browser(), HUMPS, creature=pip).status_code == 404


def test_what_spreads_on_the_island_gets_in_once(member):
    assert spread(member, (SAFE, "rest", 110), ("(max hunger age)", "eat", 45), (HUMPS, "", 64)).status_code == 204
    found = pond(member)
    assert {(s["sort"], s["why"], s["images"], s["evolutions"], s["fresh"]) for s in found} == {("behaviour", "island", 110, 2, True), ("shape", "island", 64, 2, True)}  # no more than two together
    member.delete(f"/api/pond/{found[0]['id']}")
    spread(member, (SAFE.replace("0.1", "0.3"), "rest", 200), (HUMPS.replace("3", "2"), "", 80))
    assert len(pond(member)) == 1  # of the kinds that were there before
    spread(member, ("(max hunger age)", "eat", 45))
    assert [s["formula"] for s in pond(member)][-1] == "(max hunger age)"
    assert spread(member, ("tired", "", 9)).status_code == 422


def test_each_sort_has_room_of_its_own(member, monkeypatch):
    from app import pond as p

    monkeypatch.setattr(p, "ROOM", 1)
    put_in(member, SILK)
    spread(member, (SAFE, "rest", 9), (HUMPS, "", 9))
    first = pond(member)
    assert sorted(s["sort"] for s in first) == ["behaviour", "pattern", "shape"]
    spread(member, ("(max hunger age)", "eat", 9))
    assert [s["formula"] for s in pond(member)] == [SILK, HUMPS, "(max hunger age)"]
    # one that lives in animals stays longer than one that lives nowhere
    monkeypatch.setattr(p, "ROOM", 2)
    spread(member, (SAFE.replace("hurt", "age"), "rest", 9))
    eats = pond(member)[2]["id"]
    spread(member, ("(min company 1)", "herd", 9), animals={eats: 3})
    assert [s["urge"] for s in pond(member)] == ["", "", "eat", "herd"]


@pytest.mark.parametrize(("formula", "urge", "word"), [(HUMPS, "", "(bands"), (SAFE, "rest", "(if")])
def test_an_image_takes_in_a_shape_or_a_behaviour_and_hands_it_on(member, formula, urge, word):
    id = put_living(member, formula, urge).json()["symbiont"]
    host = grow(member, "(max (cells 3 4) (noise 1.2 5))")
    tried = member.post(f"/api/pond/{id}/settle", json={"image": host["id"]}).json()
    assert word in tried["formula"] and word not in host["formula"]
    new = member.post(f"/api/pond/{id}/settled", json={"image": host["id"], "seed": tried["seed"]}).json()["image"]
    member.put("/api/kept", json={"image": new})
    assert pond(member)[0]["living"] == 1
    # what is bred from it has it too, for as long as it can be seen there
    e = member.post("/api/evolutions", json={"origin": "kept", "image": new, "pond": "none", "seed": 5, "shown": [0]}).json()
    young = e["generation"]["images"][0]
    member.put("/api/kept", json={"image": young["id"]})
    assert pond(member)[0]["living"] == 1 + (word in young["formula"])


def test_an_image_that_only_looks_like_it_is_no_host(member):
    put_living(member, "(max hunger age)", "eat")
    grow(member, "(max (cells 3 4) (noise 1.2 5))")
    assert pond(member)[0]["living"] == 0


def test_new_evolutions_meet_them_too(member):
    put_living(member, HUMPS)
    put_living(member, SAFE, "rest")
    first = member.post("/api/first", json={"origin": "chance", "seed": 1, "pond": "many"}).json()
    e = member.post("/api/evolutions", json={"origin": "chance", "seed": 1, "pond": "many", "symbionts": first["symbionts"], "shown": list(range(12))}).json()
    assert [i["formula"] for i in e["generation"]["images"]] == [i["formula"] for i in first["images"]]
    for i in e["generation"]["images"]:
        member.put("/api/kept", json={"image": i["id"]})
    assert sum(s["living"] for s in pond(member)) > 0
