# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Accounts, and looking after the people who have one: who may open one, a lost password, leaving, and what Claude costs in all."""

import os
import secrets
import subprocess
import sys

import pytest
from database import execute

WHO = {"name": "Someone", "password": "correct horse"}


def code(r):
    return r.status_code, r.json()["detail"]["code"]


@pytest.fixture(autouse=True)
def rested(app):
    """Nobody has opened an account lately."""
    from app.account import opened

    opened._seen.clear()


@pytest.fixture
def admin(app, member):
    from app.command import make_admin
    from app.db import engine
    from sqlalchemy.orm import Session

    with Session(engine) as db:
        make_admin(db, f" {member.email.upper()}")
    return member


def find(admin, email):
    return next((p for p in admin.get("/api/people").json()["members"] if p["email"] == email), None)


@pytest.fixture
def lou(browser, picture):
    """Someone with an account, an evolution from a photo, and an image kept."""
    b = browser()
    b.email = f"lou{secrets.token_hex(4)}@example.com"
    assert b.post("/api/account", json={"email": b.email, **WHO}).status_code == 201
    b.photo = b.post("/api/photos", files={"file": picture()}).json()["id"]
    e = b.post("/api/evolutions", json={"origin": "photo", "photos": [b.photo], "seed": 3, "shown": [0]}).json()
    g = b.post(f"/api/generations/{e['generation']['id']}/breed", json={"chosen": [e["generation"]["images"][0]["id"]]}).json()
    assert b.put("/api/kept", json={"image": g["generation"]["images"][0]["id"], "name": "x"}).status_code == 200
    b.post("/api/evolutions", json={"origin": "kept", "image": g["generation"]["images"][0]["id"], "seed": 3, "shown": [0]})
    return b


def test_only_an_admin_looks_after_the_people(app, admin, browser):
    lay = browser()
    lay.post("/api/account", json={"email": "lay@example.com", **WHO})
    assert not lay.get("/api/account").json()["admin"] and admin.get("/api/account").json()["admin"]
    tried = 0
    for path, methods in app.openapi()["paths"].items():
        for method in methods if path.startswith("/api/people") else ():
            assert code(lay.request(method, path.replace("{id}", "00000000-0000-0000-0000-000000000000"), json={})) == (403, "admin_only")
            tried += 1
    assert tried == 6


def test_the_admin_shuts_the_door_and_opens_it_again(admin, browser):
    guest = browser()
    guest.post("/api/evolutions", json={"origin": "chance", "seed": 7, "shown": [0]})
    opening = lambda b, name: b.post("/api/account", json={"email": f"{name}@example.com", **WHO})
    try:
        assert admin.patch("/api/people/door", json={"open": False}).status_code == 204
        assert admin.get("/api/people").json()["open"] is False
        assert browser().get("/api/account").json()["door"] == "closed"
        assert code(opening(browser(), "late")) == code(opening(guest, "guest")) == (403, "door_closed")
        assert len(guest.get("/api/evolutions").json()) == 1  # they still play
        assert browser().post("/api/account/sign-in", json={"email": admin.email, **WHO}).status_code == 200
    finally:
        admin.patch("/api/people/door", json={"open": True})
    assert browser().get("/api/account").json()["door"] == "open"
    assert opening(guest, "guest").status_code == 201


def test_programs_do_not_open_many_accounts(browser):
    opening = lambda b, n, where, **more: b.post("/api/account", json={"email": f"many{n}@example.com", **WHO, **more}, headers={"X-Real-IP": where})
    assert opening(browser(), "robot", "192.0.2.1", trap="http://spam.example").status_code == 400
    assert [opening(browser(), n, "192.0.2.1").status_code for n in range(5)] == [201] * 5
    played = browser()
    played.post("/api/evolutions", json={"origin": "chance", "seed": 7, "shown": [0]})
    assert code(opening(played, 5, "192.0.2.1")) == (429, "too_many_tries")  # playing first is no way around
    assert opening(browser(), 6, "192.0.2.2").status_code == 201


def test_someone_suspended_is_out_until_they_are_let_back_in(admin, lou, browser):
    id = find(admin, lou.email)["id"]
    assert admin.patch(f"/api/people/{id}", json={"suspended": True}).status_code == 204
    assert find(admin, lou.email)["suspended"]
    assert lou.get("/api/account").json()["email"] is None and lou.get("/api/evolutions").json() == []
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (403, "suspended")
    # only someone who knows the password is told so
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, "password": "a wrong one"})) == (401, "wrong_password")
    admin.patch(f"/api/people/{id}", json={"suspended": False})
    assert len(lou.get("/api/evolutions").json()) == 2


def test_someone_removed_leaves_nothing_and_cannot_return(admin, lou, browser):
    from app.db import engine
    from app.settings import settings
    from sqlalchemy import text

    file = settings.photos / f"{lou.photo}.jpg"
    assert file.exists()
    id = find(admin, lou.email)["id"]
    assert admin.delete(f"/api/people/{id}").status_code == 204
    assert find(admin, lou.email) is None and not file.exists()
    with engine.connect() as db:
        for table in ("evolution", "photo", "kept", "choice", "sign_in"):
            assert db.scalar(text(f"select count(*) from {table} where person_id = '{id}'")) == 0
    assert lou.get("/api/account").json()["email"] is None and lou.get("/api/evolutions").json() == []
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (401, "wrong_password")
    assert code(admin.delete(f"/api/people/{id}")) == (404, "person_missing")


def test_an_admin_cannot_shut_themself_out(admin):
    id = find(admin, admin.email)["id"]
    assert find(admin, admin.email)["you"]
    assert code(admin.delete(f"/api/people/{id}")) == (409, "yourself")
    assert code(admin.patch(f"/api/people/{id}", json={"suspended": True})) == (409, "yourself")


def test_no_account_no_admin(app):
    from app.command import make_admin
    from app.db import engine
    from sqlalchemy.orm import Session

    with Session(engine) as db, pytest.raises(SystemExit):
        make_admin(db, "nobody@example.com")


# ---- a lost password


def test_a_lost_password_is_replaced_by_a_link(admin, lou, browser):
    path = f"/api/people/{find(admin, lou.email)['id']}/new-password"
    old, link = admin.post(path).json(), admin.post(path).json()
    assert code(browser().post("/api/account/new-password/whose", json=old)) == (404, "link_unknown")  # only the last one works
    b = browser()
    assert b.post("/api/account/new-password/whose", json=link).json() == {"email": lou.email}
    assert code(b.post("/api/account/new-password", json={**link, "password": "7 chars"})) == (422, "password_short")
    assert b.post("/api/account/new-password", json={**link, "password": "battery staple"}).json()["email"] == lou.email
    assert len(b.get("/api/evolutions").json()) == 2
    # wherever they were signed in, they are not any more, and the link has done its work
    assert lou.get("/api/account").json()["email"] is None and lou.get("/api/evolutions").json() == []
    assert code(browser().post("/api/account/new-password", json={**link, "password": "battery staple"})) == (404, "link_unknown")
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (401, "wrong_password")
    assert browser().post("/api/account/sign-in", json={"email": lou.email, "password": "battery staple"}).status_code == 200


def test_a_link_lasts_a_day_and_lets_nobody_suspended_in(admin, lou, browser):
    id = find(admin, lou.email)["id"]
    link = admin.post(f"/api/people/{id}/new-password").json()
    admin.patch(f"/api/people/{id}", json={"suspended": True})
    assert code(browser().post("/api/account/new-password", json={**link, "password": "battery staple"})) == (403, "suspended")
    admin.patch(f"/api/people/{id}", json={"suspended": False})
    execute("update new_password set created = created - interval '25 hours'")
    assert code(browser().post("/api/account/new-password", json={**link, "password": "battery staple"})) == (404, "link_unknown")


def test_the_server_makes_a_link_for_an_admin_who_is_locked_out(app, admin, browser):
    from app.db import engine

    env = {**os.environ, "DATABASE_URL": engine.url.render_as_string(hide_password=False)}
    made = subprocess.run([sys.executable, "-m", "app.command", "password", admin.email], capture_output=True, text=True, check=True, env=env)
    assert browser().post("/api/account/new-password/whose", json={"code": made.stdout.strip()}).json() == {"email": admin.email}


# ---- leaving


def test_someone_leaves_with_everything_they_made(lou, browser, picture):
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
    for table in ("evolution", "photo", "kept", "choice", "sign_in", "asking", "draft", "worn", "snapshot"):
        assert execute(f"select count(*) from {table} where person_id = :id", id=id).scalar_one() == 0
    assert lou.get("/api/account").json()["email"] is None
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (401, "wrong_password")


def test_whoever_looks_after_the_people_does_not_leave(admin):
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


def test_what_was_spent_is_known_to_the_admin_and_forgotten_after_a_day(admin):
    execute("delete from spent")
    execute("insert into spent (dollars, created) values (1.25, now()), (0.5, now()), (9, now() - interval '25 hours')")
    seen = admin.get("/api/people").json()
    assert (seen["spent"], seen["limit"]) == (1.75, 5)
