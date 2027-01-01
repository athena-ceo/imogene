# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What a member does, step by step: seen only of those who say yes, until they take it back."""

import secrets
from datetime import timedelta

import pytest
from database import execute
from test_evolutions import breed
from test_people import WHO, admin, code, find, rested  # noqa: F401

CHANCE = {"origin": "chance", "seed": 7, "shown": [0, 1]}


def open_garden(browser, **more):
    b = browser()
    b.email = f"ana{secrets.token_hex(4)}@example.com"
    b.me = b.post("/api/account", json={"email": b.email, **WHO, **more}).json()
    return b


@pytest.fixture
def ana(browser):
    """Someone who ticked the box."""
    return open_garden(browser, followed=True, why="keep")


def steps(b):
    return [tuple(r) for r in execute("select what, many from step join person on person.id = person_id where email = :e order by step.id", e=b.email)]


def seen(admin, b):  # noqa: F811
    return admin.get(f"/api/people/{find(admin, b.email)['id']}/history")


def did(visit):
    return [(d["what"], d["area"], d["many"]) for d in visit["did"]]


def age(b, **ago):
    """As if all so far had been done so long ago."""
    execute("update step set since = since - :ago, until = until - :ago where person_id = (select id from person where email = :e)", ago=timedelta(**ago), e=b.email)


def test_nobody_is_followed_who_did_not_say_so(admin, browser):  # noqa: F811
    lay = open_garden(browser)
    assert lay.me["followed"] is False
    lay.post("/api/evolutions", json=CHANCE)
    assert lay.post("/api/account/step", json={"what": "opened island"}).status_code == 204
    assert steps(lay) == []
    assert find(admin, lay.email)["followed"] is False
    assert code(seen(admin, lay)) == (404, "not_followed")


def test_what_someone_does_is_told_in_a_few_words(admin, ana, picture):  # noqa: F811
    assert ana.me["followed"] is True
    e = ana.post("/api/evolutions", json=CHANCE).json()
    for _ in range(2):
        g = e["generation"]
        e = breed(ana, g, [i for i in g["images"] if i["shown"] is not None][:1])
        ana.put(f"/api/generations/{e['generation']['id']}/shown", json={"shown": [0, 1]})
        e = ana.get(f"/api/evolutions/{e['id']}").json()
    for name in ("one", "another"):  # the second time it is only named
        ana.put("/api/kept", json={"image": e["generation"]["images"][0]["id"], "name": name})
    ana.post("/api/photos", files={"file": picture()})
    ana.put("/api/island", json={"seed": 3, "relief": None})
    for what in ("opened images", "opened island", "opened life", "opened album", "opened life"):
        ana.post("/api/account/step", json={"what": what})
    found = seen(admin, ana).json()
    assert (found["name"], found["email"]) == ("Someone", ana.email) and found["followed"][:10] == found["joined"][:10]
    [visit] = found["visits"]
    # a page is not told where something was done, and once where nothing was
    assert did(visit) == [
        ("joined keep", "images", 1), ("chance", "images", 1), ("bred", "images", 2), ("kept", "images", 1), ("brought", "images", 1),
        ("shaped", "island", 1), ("opened album", "album", 1), ("opened life", "life", 1),
    ]  # fmt: skip
    assert visit["many"] == 9


def test_a_pause_begins_another_visit(admin, ana):  # noqa: F811
    age(ana, minutes=20)
    ana.post("/api/account/step", json={"what": "shared"})
    ana.post("/api/account/step", json={"what": "shared"})
    age(ana, minutes=40)
    ana.post("/api/account/step", json={"what": "shared"})
    visits = seen(admin, ana).json()["visits"]
    assert [did(v) for v in visits] == [[("shared", "images", 1)], [("joined keep", "images", 1), ("shared", "images", 2)]]
    age(ana, hours=2)
    ana.post("/api/account/step", json={"what": "opened"})
    assert did(seen(admin, ana).json()["visits"][0]) == [("opened", "images", 1)]


def test_taking_it_back_erases_it_at_once(admin, ana):  # noqa: F811
    assert steps(ana) == [("joined keep", 1)]
    assert ana.patch("/api/account", json={"followed": True}).json()["followed"] is True
    assert steps(ana) == [("joined keep", 1)]  # no second yes: nothing begins again
    assert ana.patch("/api/account", json={"name": "Ana"}).json()["followed"] is True
    assert ana.patch("/api/account", json={"followed": False}).json() == {**ana.me, "name": "Ana", "followed": False}
    ana.post("/api/evolutions", json=CHANCE)
    assert steps(ana) == [] and code(seen(admin, ana)) == (404, "not_followed")
    ana.patch("/api/account", json={"followed": True})
    ana.post("/api/evolutions", json=CHANCE)
    assert steps(ana) == [("chance", 1)]


def test_a_step_on_its_way_is_not_kept_after_the_no(ana):
    """Another request had read the yes just before it was taken back."""
    from app.db import Sessions
    from app.history import noted
    from app.models import Person

    with Sessions() as db:
        person = db.query(Person).filter(Person.email == ana.email).one()
        assert person.followed
        ana.patch("/api/account", json={"followed": False})
        noted(db, person, "bred")
        db.commit()
    assert steps(ana) == []


def test_steps_are_forgotten_after_a_year_and_with_the_account(ana, browser):
    from app.db import Sessions
    from app.history import STEPS_LAST
    from app.leaving import sweep

    age(ana, days=STEPS_LAST.days + 1)
    ana.post("/api/account/step", json={"what": "shared"})
    with Sessions() as db:
        sweep(db)
    assert steps(ana) == [("shared", 1)]
    id = execute("select id from person where email = :e", e=ana.email).scalar_one()
    assert ana.post("/api/account/leave", json={"password": WHO["password"]}).status_code == 204
    assert execute("select count(*) from step where person_id = :id", id=id).scalar_one() == 0


def test_only_a_few_words_can_be_noted(ana, visitor):
    assert ana.post("/api/account/step", json={"what": "looked at a photo of someone"}).status_code == 422
    assert ana.post("/api/account/step", json={"what": "bred"}).status_code == 422  # the server knows that by itself
    assert visitor.post("/api/account/step", json={"what": "shared"}).status_code == 401


def test_what_was_played_before_the_yes_is_not_told(browser):
    b = browser()
    b.email = f"bea{secrets.token_hex(4)}@example.com"
    b.post("/api/evolutions", json=CHANCE)
    b.post("/api/account", json={"email": b.email, **WHO, "followed": True})
    assert steps(b) == [("joined", 1)]


def test_every_word_that_is_noted_is_known_here_and_in_the_browser():
    import re
    from pathlib import Path
    from typing import get_args

    from app.history import AREAS, Done, Shown

    here = Path(__file__).parents[1]
    source = "".join(p.read_text() for p in (here / "app").glob("*.py"))
    found = set(re.findall(r'noted\(db, person, "([^"]+)"', source)) | {"chance", "photo", "formula", "again"}  # from what something begins
    assert found == set(get_args(Done))
    shown = set(get_args(Shown))
    assert set(AREAS) <= found | shown
    told = (here.parent / "web/src/words.ts").read_text().split("    did: {\n")[1].split("    }")[0]
    assert {a or b for a, b in re.findall(r"^      (?:'([^']+)'|(\w+)):", told, re.M)} == (found | shown) - {"joined"}


def test_creatures_portraits_and_the_island_are_noted_too(ana, picture):
    look = {"genes": {}, "name": "Pip", "skin": {"own": "Blue cells"}}
    pip = ana.post("/api/creatures", json=look).json()["id"]
    ana.patch(f"/api/creatures/{pip}", json={"skin": {"own": "Scales"}})
    ana.patch(f"/api/creatures/{pip}", json={"name": "Pop"})  # a name alone is not worth telling
    ana.post("/api/album", files={"file": picture(120, 150)}, data={"name": "Pop"})
    ana.put("/api/island/sky", json={"own": "scales"})
    assert steps(ana)[1:] == [("kept creature", 1), ("dressed", 1), ("portrait", 1), ("placed", 1)]
