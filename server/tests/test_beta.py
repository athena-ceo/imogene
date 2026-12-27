# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The public beta: coming in without an invitation, a lost password, leaving, and what Claude costs in all."""

import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text
from test_invitations import WHO, admin, beta, closed, code, find, invitation, lou  # noqa: F401


@pytest.fixture
def open_door(closed):  # noqa: F811
    from app.account import opened

    opened._seen.clear()
    beta(on=True, places=2)


def join(browser, name, **more):
    b = browser()
    b.email = f"{name}@example.com"
    b.answer = b.post("/api/account", json={"email": b.email, **WHO, **more})
    return b


def door(browser):
    return browser().get("/api/account").json()["door"]


def execute(statement, **values):
    from app.db import engine

    with engine.begin() as db:
        return db.execute(text(statement), values)


@pytest.mark.usefixtures("open_door")
def test_people_open_an_account_until_the_places_are_taken(browser, admin):  # noqa: F811
    assert door(browser) == "open"
    assert browser().get("/api/account").json()["admitted"] is False  # an account first
    first = join(browser, "beta1")
    assert first.answer.status_code == 201 and first.get("/api/evolutions").status_code == 200
    assert admin.get("/api/people").json()["beta"] == {"on": True, "places": 2, "left": 1}
    join(browser, "beta2")
    assert door(browser) == "full"
    assert code(join(browser, "beta3").answer) == (401, "beta_full")
    # ten more
    assert admin.patch("/api/people/beta", json={"places": 12}).status_code == 204
    assert admin.get("/api/people").json()["beta"] == {"on": True, "places": 12, "left": 10}
    assert join(browser, "beta3").answer.status_code == 201
    # and over
    admin.patch("/api/people/beta", json={"on": False})
    assert door(browser) == "closed"
    assert code(join(browser, "beta4").answer) == (401, "invitation_needed")
    assert first.get("/api/evolutions").status_code == 200
    assert admin.patch("/api/people/beta", json={"places": -1}).status_code == 422


@pytest.mark.usefixtures("open_door")
def test_an_invitation_takes_no_place_and_works_when_there_are_none(browser, admin, invitation):  # noqa: F811
    a = browser()
    a.post("/api/account/invitation", json=invitation)
    a.post("/api/account", json={"email": "invited@example.com", **WHO})
    assert admin.get("/api/people").json()["beta"]["left"] == 2
    admin.patch("/api/people/beta", json={"places": 0})
    made = admin.post("/api/people/invitations", json={"name": "Bo"}).json()
    b = browser()
    b.post("/api/account/invitation", json=made)
    assert b.post("/api/account", json={"email": "bo@example.com", **WHO}).status_code == 201


@pytest.mark.usefixtures("open_door")
def test_the_last_place_is_taken_once(browser):
    beta(on=True, places=1)
    with ThreadPoolExecutor(6) as crowd:
        answers = [b.answer.status_code for b in crowd.map(lambda n: join(browser, f"crowd{n}"), range(6))]
    assert sorted(answers) == [201, 401, 401, 401, 401, 401]


@pytest.mark.usefixtures("open_door")
def test_programs_do_not_take_the_places(browser):
    beta(on=True, places=50)
    assert join(browser, "robot", trap="http://spam.example").answer.status_code == 400
    here, there = {"X-Real-IP": "192.0.2.1"}, {"X-Real-IP": "192.0.2.2"}
    opening = lambda n, where: browser().post("/api/account", json={"email": f"many{n}@example.com", **WHO}, headers=where)
    assert [opening(n, here).status_code for n in range(5)] == [201] * 5
    assert code(opening(5, here)) == (429, "too_many_tries")
    assert opening(6, there).status_code == 201


# ---- a lost password


@pytest.mark.usefixtures("closed")
def test_a_lost_password_is_replaced_by_a_link(admin, lou, browser):  # noqa: F811
    path = f"/api/people/{find(admin, lou.email)['id']}/new-password"
    old, link = admin.post(path).json(), admin.post(path).json()
    assert code(browser().post("/api/account/new-password/whose", json=old)) == (404, "link_unknown")  # only the last one works
    b = browser()
    assert b.post("/api/account/new-password/whose", json=link).json() == {"email": lou.email}
    assert code(b.post("/api/account/new-password", json={**link, "password": "7 chars"})) == (422, "password_short")
    assert b.post("/api/account/new-password", json={**link, "password": "battery staple"}).json()["email"] == lou.email
    assert len(b.get("/api/evolutions").json()) == 2
    # wherever they were signed in, they are not any more, and the link has done its work
    assert code(lou.get("/api/evolutions")) == (401, "invitation_needed")
    assert code(browser().post("/api/account/new-password", json={**link, "password": "battery staple"})) == (404, "link_unknown")
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (401, "wrong_password")
    assert browser().post("/api/account/sign-in", json={"email": lou.email, "password": "battery staple"}).status_code == 200


@pytest.mark.usefixtures("closed")
def test_a_link_lasts_a_day_and_lets_nobody_suspended_in(admin, lou, browser):  # noqa: F811
    id = find(admin, lou.email)["id"]
    link = admin.post(f"/api/people/{id}/new-password").json()
    admin.patch(f"/api/people/{id}", json={"suspended": True})
    assert code(browser().post("/api/account/new-password", json={**link, "password": "battery staple"})) == (403, "suspended")
    admin.patch(f"/api/people/{id}", json={"suspended": False})
    execute("update new_password set created = created - interval '25 hours'")
    assert code(browser().post("/api/account/new-password", json={**link, "password": "battery staple"})) == (404, "link_unknown")


def test_the_server_makes_a_link_for_an_admin_who_is_locked_out(app, admin, browser):  # noqa: F811
    from app.db import engine

    env = {**os.environ, "DATABASE_URL": engine.url.render_as_string(hide_password=False)}
    made = subprocess.run([sys.executable, "-m", "app.command", "password", admin.email], capture_output=True, text=True, check=True, env=env)
    assert browser().post("/api/account/new-password/whose", json={"code": made.stdout.strip()}).json() == {"email": admin.email}


# ---- leaving


@pytest.mark.usefixtures("closed")
def test_someone_leaves_with_everything_they_made(lou, browser, picture):  # noqa: F811
    from app.settings import settings

    portrait = lou.post("/api/album", files={"file": picture()}, data={"name": "Pip"}).json()["id"]
    assert lou.get("/api/account/leave").json() == {"evolutions": 2, "kept": 1, "photos": 1, "creatures": 0, "portraits": 1}
    assert lou.put("/api/island/sky", json={"kept": lou.get("/api/kept").json()[0]["kept"]}).status_code == 204
    assert code(lou.post("/api/account/leave", json={"password": "not this one"})) == (401, "password_wrong")
    files = [settings.photos / f"{id}.jpg" for id in (lou.photo, portrait)]
    assert all(f.exists() for f in files)
    id = execute("select id from person where email = :email", email=lou.email).scalar_one()
    assert lou.post("/api/account/leave", json={"password": WHO["password"]}).status_code == 204
    assert not any(f.exists() for f in files)
    for table in ("evolution", "photo", "kept", "choice", "sign_in", "invitation", "asking", "draft", "worn", "snapshot"):
        assert execute(f"select count(*) from {table} where person_id = :id", id=id).scalar_one() == 0
    assert lou.get("/api/account").json()["admitted"] is False
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (401, "wrong_password")


def test_whoever_looks_after_the_people_does_not_leave(admin):  # noqa: F811
    assert code(admin.post("/api/account/leave", json={"password": WHO["password"]})) == (409, "admin_stays")


def test_a_password_is_not_guessed_by_leaving(member):
    for _ in range(8):
        assert member.post("/api/account/leave", json={"password": "a guess"}).status_code == 401
    assert code(member.post("/api/account/leave", json={"password": WHO["password"]})) == (429, "too_many_tries")


# ---- what Claude costs


def test_the_price_of_an_answer():
    from app.claude import _price

    assert _price("claude-opus-5-6", 1000, 0, 0, 1000) == pytest.approx(0.024)
    assert _price("claude-opus-5-6", 0, 10_000, 1000, 0) == pytest.approx(0.007)
    assert _price("claude-haiku-5-5", 2000, 0, 0, 600) == pytest.approx(0.0005)
    assert _price("unheard-of", 1000, 0, 0, 0) >= _price("claude-opus-5-6", 1000, 0, 0, 0)


def test_what_was_spent_is_known_to_the_admin_and_forgotten_after_a_day(admin):  # noqa: F811
    execute("delete from spent")
    execute("insert into spent (dollars, created) values (1.25, now()), (0.5, now()), (9, now() - interval '25 hours')")
    seen = admin.get("/api/people").json()
    assert (seen["spent"], seen["limit"]) == (1.75, 5)
