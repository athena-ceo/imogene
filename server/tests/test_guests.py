# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Whoever has no account yet: what they may do, what it may cost, how long it is kept, and what is counted."""

import json
from datetime import timedelta

import claude
import pytest
from database import execute
from test_criteria import COLD, look, small
from test_evolutions import breed as bred
from test_evolutions import show
from test_people import WHO, admin, code  # noqa: F401

CHANCE = {"origin": "chance", "seed": 7, "shown": [0, 1]}
NOWHERE = "00000000-0000-0000-0000-000000000000"

# what a visitor may do, which costs nothing and stays theirs: every other address asks for an account
OPEN = """
DELETE /api/album/{id}
DELETE /api/evolutions/{id}
DELETE /api/photos/{id}
DELETE /api/pond/{id}
GET /api/account
GET /api/album
GET /api/album/{id}
GET /api/characters
GET /api/creatures
GET /api/evolutions
GET /api/evolutions/{id}
GET /api/health
GET /api/images/{id}/family
GET /api/journey
GET /api/kept
GET /api/photos
GET /api/photos/{id}
GET /api/playground
GET /api/playground/genes
GET /api/pond
GET /api/pond/stirring
GET /api/pond/{id}/line
PATCH /api/evolutions/{id}
POST /api/account
POST /api/account/asked
POST /api/account/new-password
POST /api/account/new-password/whose
POST /api/account/sign-in
POST /api/account/sign-out
POST /api/evolutions
POST /api/first
POST /api/generations/{id}/again
POST /api/generations/{id}/breed
POST /api/generations/{id}/more
POST /api/images/{id}/put-back
POST /api/playground/images/{id}
POST /api/playground/keep
POST /api/playground/offers
POST /api/playground/undo
POST /api/pond
POST /api/pond/island
POST /api/pond/living
POST /api/pond/stirring
POST /api/pond/{id}/settle
POST /api/pond/{id}/settled
PUT /api/generations/{id}/shown
PUT /api/playground
"""


@pytest.fixture
def guest(browser):
    b = browser()
    b.begun = b.post("/api/evolutions", json=CHANCE).json()
    return b


def breed(b, e):
    """Breeds from the first image, and looks at what comes."""
    e = bred(b, e["generation"], [i for i in e["generation"]["images"] if i["shown"] is not None][:1])
    return {**e, "generation": show(b, e["generation"])}


def tallies():
    return dict(execute("select what, sum(many) from tally group by what").all())


@pytest.fixture
def since(app):
    """What was counted from here on."""
    before = tallies()
    return lambda: {what: n - before.get(what, 0) for what, n in tallies().items() if n != before.get(what, 0)}


def age(b, days):
    """As if they had last come so many days ago, when they also began."""
    execute(
        "update person set seen = current_date - :days, created = now() - make_interval(days => :days) where id = (select person_id from evolution where id = :id)",
        days=days,
        id=b.begun["id"],
    )


def test_every_address_is_known_to_be_open_or_closed(app):
    """Every address of the server, so that a new one cannot be forgotten."""
    from app.account import admin, member

    def asked(dependant):
        yield dependant.call
        for d in dependant.dependencies:
            yield from asked(d)

    found = [r for part in app.routes for r in getattr(getattr(part, "original_router", None), "routes", [part]) if hasattr(r, "dependant")]
    assert len(found) == sum(len(methods) for methods in app.openapi()["paths"].values())
    free = {f"{m} {r.path}" for r in found if not {member, admin} & set(asked(r.dependant)) for m in r.methods}
    assert sorted(free) == sorted(OPEN.strip().splitlines())


def test_nothing_a_visitor_does_reaches_claude(guest, words, picture):
    e, g = guest.begun["id"], guest.begun["generation"]
    execute("update evolution set look_for = 'cold', criteria = cast(:c as json) where id = :id", c=json.dumps([COLD]), id=e)
    tried = [
        guest.post("/api/words", json={"text": "bronze coral"}),
        guest.put(f"/api/evolutions/{e}/look-for", json={"text": "calm"}),
        look(guest, guest.begun, _0=small("navy")),
        guest.post(f"/api/images/{g['images'][0]['id']}/name", json={"language": "en", "picture": small("navy")}),
        guest.post("/api/creatures/words", json={"text": "a heron"}),
        guest.post("/api/photos", files={"file": picture()}),
    ]
    assert [code(r) for r in tried] == [(403, "account_needed")] * len(tried)
    assert claude.asked == []


def test_claude_never_answers_without_an_account(app):
    from app.claude import count
    from app.db import engine
    from app.models import Person
    from fastapi import HTTPException
    from sqlalchemy.orm import Session

    with Session(engine) as db, pytest.raises(HTTPException) as refused:
        count(db, Person(), "formulas", "calm")
    assert refused.value.detail == {"code": "account_needed"}


def test_what_a_visitor_grew_stays_theirs_when_they_open_an_account(guest):
    grown = breed(guest, guest.begun)
    assert guest.post("/api/account", json={"email": "grower@example.com", **WHO}).status_code == 201
    assert [e["id"] for e in guest.get("/api/evolutions").json()] == [grown["id"]]


def test_a_program_is_slowed_down_and_a_member_is_not(browser, member):
    from app.account import grown

    grown._seen.clear()
    here = {"X-Real-IP": "192.0.2.9"}
    ask = lambda b, where: b.post("/api/account/asked", json={"why": "keep"}, headers=where)
    b = browser()
    assert {ask(b, here).status_code for _ in range(grown.times)} == {204}
    assert code(ask(b, here)) == (429, "too_fast")
    assert code(b.post("/api/first", json={"origin": "chance"}, headers=here)) == (429, "too_fast")
    assert ask(b, {"X-Real-IP": "192.0.2.10"}).status_code == 204
    assert member.post("/api/first", json={"origin": "chance"}, headers=here).status_code == 200


# ---- how long it is kept


def test_visitors_who_do_not_return_are_forgotten(guest, browser, member):
    from app.db import Sessions
    from app.leaving import GUEST_LASTS, TALLY_LASTS, sweep

    member.begun = member.post("/api/evolutions", json=CHANCE).json()
    gone = browser()
    gone.begun = gone.post("/api/evolutions", json=CHANCE).json()
    age(guest, GUEST_LASTS.days)
    age(gone, GUEST_LASTS.days + 1)
    age(member, 400)
    for days in (TALLY_LASTS.days, TALLY_LASTS.days + 1):
        execute("insert into tally values (current_date - :days, 'opened', 1)", days=days)
    with Sessions() as db:
        sweep(db)
    there = lambda b: execute("select count(*) from evolution where id = :id", id=b.begun["id"]).scalar_one()
    assert (there(guest), there(gone), there(member)) == (1, 0, 1)
    assert gone.get("/api/evolutions").json() == []
    assert execute("delete from tally where day < current_date - 700 returning day").rowcount == 1


def test_coming_back_gives_another_thirty_days(guest):
    age(guest, 20)
    guest.get("/api/account")
    assert execute("select current_date - seen from person join evolution on person_id = person.id where evolution.id = :id", id=guest.begun["id"]).scalar_one() == 0


# ---- what is counted


def test_a_newcomer_is_counted_at_each_step(browser, since):
    b = browser()
    b.get("/api/account")
    assert since() == {"opened": 1}
    e = b.begun = b.post("/api/evolutions", json=CHANCE).json()
    b.get("/api/account")
    assert since() == {"opened": 1, "guests": 1, "grew": 1}
    for _ in range(4):
        e = breed(b, e)
    b.post("/api/evolutions", json=CHANCE)
    assert since() == {"opened": 1, "guests": 1, "grew": 1, "bred": 1}
    b.post("/api/account/asked", json={"why": "photo"})
    b.post("/api/account", json={"email": "steps@example.com", "why": "photo", **WHO})
    assert since() == {"opened": 1, "guests": 1, "grew": 1, "bred": 1, "asked": 1, "asked photo": 1, "joined": 1, "joined photo": 1, "members": 1}
    breed(b, e)
    assert since()["bred"] == 1


def test_each_day_counts_once(guest, member, since):
    age(guest, 1)
    for _ in range(3):
        guest.get("/api/evolutions")
    assert since() == {"guests": 1, "back": 1}
    execute("update person set seen = current_date - 1, created = now() - interval '3 days' where id = (select person_id from evolution where id = :id)", id=guest.begun["id"])
    guest.get("/api/account")
    assert since() == {"guests": 2, "back": 1}  # back once, however often
    execute("update person set seen = current_date - 1 where email = :email", email=member.email)
    member.get("/api/account")
    assert since() == {"guests": 2, "back": 1, "members": 1}


def test_what_was_wanted_is_one_of_a_few_words(visitor):
    assert visitor.post("/api/account/asked", json={"why": "something private"}).status_code == 422


def test_the_admin_sees_how_it_goes(admin, guest, picture):  # noqa: F811
    from app.activity import today

    execute("delete from tally")
    for days, what, many in ((0, "opened", 9), (0, "guests", 4), (3, "guests", 6), (3, "members", 2), (3, "asked keep", 3), (3, "asked", 3), (40, "opened", 100)):
        execute("insert into tally values (:day, :what, :many)", day=today() - timedelta(days=days), what=what, many=many)
    admin.post("/api/photos", files={"file": picture()})
    week = admin.get("/api/people/activity?days=7").json()
    assert week["steps"] == {"opened": 9, "grew": 0, "bred": 0, "asked": 3, "joined": 0}
    assert [(d["guests"], d["members"]) for d in week["days"]] == [(0, 0)] * 3 + [(6, 2), (0, 0), (0, 0), (4, 0)]
    assert week["days"][-1]["day"] == today().isoformat()
    assert {r["why"]: r["asked"] for r in week["reasons"]} == {"keep": 3, "photo": 0, "words": 0, "creatures": 0, "island": 0, "garden": 0}
    assert week["made"]["photos"] >= 1 and week["members"] >= 1 and week["guests"] >= 1 and week["size"] > 1e6
    whole = admin.get("/api/people/activity").json()
    assert whole["steps"]["opened"] == 109 and len(whole["days"]) == 41
    assert admin.get("/api/people/activity?days=0").status_code == 422


def test_before_anything_is_counted_there_is_today(admin):  # noqa: F811
    execute("delete from tally")
    seen = admin.get("/api/people/activity?days=30").json()
    assert len(seen["days"]) == 1 and set(seen["steps"].values()) == {0}
