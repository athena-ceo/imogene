# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The life on someone's island is found again as it was left, and is always one single life."""

from base64 import b64encode

import pytest
from test_creatures import born, change, names, there

LAND = {"seed": 7, "country": b64encode(b"a country").decode()}


def come(browser, creatures, known=0, at=1, land=LAND, line=1):
    landings = [{"creature": c["id"], "line": line + k, "at": at, "x": 88.5, "y": 40.25, "many": 16, "genes": [0.1 * (k + 1)] * 13} for k, c in enumerate(creatures)]
    r = browser.post("/api/life/landings", json={"known": known, "land": land, "landings": landings})
    return r, landings


def state(tick):
    return b64encode(f"moment {tick}".encode()).decode()


def live(browser, *ticks, known=1, moments=None):
    chapters = [{"tick": t, "page": {"tick": t, "marks": []}} for t in ticks]
    return browser.post("/api/life/chapters", json={"known": known, "chapters": chapters, "last": {"tick": ticks[-1], "state": state(ticks[-1])}, "moments": moments or [ticks[-1]]})


def life(browser):
    r = browser.get("/api/life")
    assert r.status_code == 200
    return r.json()


NOTHING = {"landings": [], "chapters": [], "moments": []}


def test_a_life_is_found_again_as_it_was_left(member):
    assert life(member) == NOTHING
    pip, dot = born(member, "Pip"), born(member, "Dot")
    r, landings = come(member, [pip, dot])
    assert r.status_code == 204
    assert life(member) == {**NOTHING, "land": LAND, "landings": landings}
    assert live(member, 1000, 2000, known=2).status_code == 204
    assert live(member, 3000, known=2, moments=[2000, 3000]).status_code == 204
    found = life(member)
    assert [c["tick"] for c in found["chapters"]] == [1000, 2000, 3000] and found["chapters"][0]["page"] == {"tick": 1000, "marks": []}
    assert found["moments"] == [2000, 3000] and found["last"] == {"tick": 3000, "state": state(3000)}
    assert member.get("/api/life/moments/2000").json() == {"tick": 2000, "state": state(2000)}


def test_moments_no_longer_worth_their_place_go_and_chapters_stay(member):
    come(member, [born(member)])
    for t in (1000, 2000, 3000):
        live(member, t, moments=[t] if t < 3000 else [1000, 3000])
    assert life(member)["moments"] == [3000]  # 1000 was already gone
    assert len(life(member)["chapters"]) == 3
    assert member.get("/api/life/moments/1000").status_code == 404


def test_whoever_comes_later_changes_only_what_follows(member):
    a, b = born(member, "A"), born(member, "B")
    come(member, [a])
    for t in (1000, 2000, 3000):
        live(member, t, moments=[1000, 2000, 3000][: t // 1000])
    r, _ = come(member, [b], known=1, at=2001, land=None, line=2)
    assert r.status_code == 204
    found = life(member)
    assert [c["tick"] for c in found["chapters"]] == found["moments"] == [1000, 2000] and [l["line"] for l in found["landings"]] == [1, 2]


def test_two_screens_never_mix_two_lives(member):
    a, b = born(member, "A"), born(member, "B")
    come(member, [a])
    assert live(member, 1000).status_code == 204
    assert live(member, 1000).status_code == 204  # both lived the same
    come(member, [b], known=1, at=1500, land=None, line=2)
    for r in (live(member, 2000), come(member, [b], known=1, at=1700)[0], come(member, [b], known=0)[0]):
        assert r.status_code == 409 and r.json()["detail"]["code"] == "life_elsewhere"
    assert len(life(member)["landings"]) == 2 and life(member)["moments"] == [1000]


def test_a_screen_that_is_behind_takes_nothing_from_one_that_is_ahead(member):
    come(member, [born(member)])
    live(member, 1000)
    live(member, 2000, 3000, moments=[1000, 3000])
    assert live(member, 2000, moments=[1000, 2000]).status_code == 204
    assert life(member)["moments"] == [1000, 2000, 3000] and life(member)["last"]["tick"] == 3000


def test_nobody_lives_where_nobody_came(member):
    assert live(member, 1000, known=1).status_code == 409
    assert come(member, [born(member)], land=None)[0].status_code == 409
    assert life(member) == NOTHING


def test_a_creature_whose_descendants_live_on_the_island_stays_known_until_it_is_reshaped(member):
    a, b = born(member, "A"), born(member, "B")
    come(member, [a])
    assert member.get("/api/island").json()["alive"] is True
    change(member, a, kept=False)
    change(member, b, kept=False)
    assert names(member) == {"A": False, "B": False}
    change(member, born(member, "C"), kept=False)
    assert names(member) == {"A": False, "C": False}
    assert member.put("/api/island", json={"seed": 9}).status_code == 204
    assert life(member) == NOTHING and member.get("/api/island").json()["alive"] is False
    change(member, born(member, "D"), kept=False)
    assert names(member) == {"D": False}


@pytest.mark.parametrize(
    "wrong",
    [
        {"landings": []},
        {"land": {"seed": 1, "country": "not one"}},
        *({"landings": [{"line": 1, "at": 1, "x": 1, "y": 1, "many": 1, "genes": [0.5] * 13, **w}]} for w in ({"genes": [0.5] * 12}, {"genes": [2] * 13}, {"at": 0}, {"x": 176}, {"many": 0}, {"line": 0})),
    ],
)
def test_who_could_not_come_ashore_is_refused(member, wrong):
    id = born(member)["id"]
    body = {"known": 0, "land": LAND, **wrong}
    body["landings"] = [{"creature": id, **l} for l in body.get("landings", [])]
    assert member.post("/api/life/landings", json=body).status_code == 422


@pytest.mark.parametrize("wrong", [{"chapters": []}, {"moments": [1000]}, {"last": {"tick": 1000, "state": state(1)}}, {"moments": []}, {"chapters": [{"tick": 2000, "page": {"long": "x" * 20_000}}]}])
def test_what_was_not_lived_whole_is_refused(member, wrong):
    come(member, [born(member)])
    body = {"known": 1, "chapters": [{"tick": 2000, "page": {}}], "last": {"tick": 2000, "state": state(2000)}, "moments": [2000]}
    assert member.post("/api/life/chapters", json={**body, **wrong}).status_code == 422
    assert life(member)["chapters"] == []


def test_a_life_is_its_owners_alone_and_goes_with_them(member, visitor, browser):
    from app.db import engine
    from sqlalchemy import text

    mine = born(member)
    come(member, [mine])
    live(member, 1000)
    assert visitor.get("/api/life").status_code == 401
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": "neighbour@example.com", "password": "correct horse"}).status_code == 201
    assert life(other) == NOTHING and other.get("/api/life/moments/1000").status_code == 404
    assert come(other, [mine])[0].json()["detail"]["code"] == "creature_missing"
    count = lambda: [engine.connect().execute(text(f"select count(*) from {t}")).scalar() for t in ("life", "landing", "chapter", "moment")]
    before = count()
    assert member.post("/api/account/leave", json={"password": "correct horse"}).status_code == 204
    assert count() == [n - 1 for n in before]
