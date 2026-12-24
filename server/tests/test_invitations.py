# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import pytest

WHO = {"name": "Someone", "password": "correct horse"}
CHANCE = {"origin": "chance", "seed": 7}


def beta(on, places):
    """The public beta, with nobody in it yet."""
    from app.db import engine
    from sqlalchemy import text

    with engine.begin() as db:
        db.execute(text("update person set beta = false"))
        db.execute(text('update beta set "on" = :on, places = :places'), {"on": on, "places": places})


@pytest.fixture
def closed(app, monkeypatch, member):
    """Invitations are asked for from now on, with no public beta; the member opened their account before."""
    from app.settings import settings

    monkeypatch.setattr(settings, "invited_only", True)
    beta(on=False, places=20)


@pytest.fixture
def invitation(app):
    from app.account import invite
    from app.db import engine
    from sqlalchemy.orm import Session

    with Session(engine) as db:
        return {"code": invite(db, "Ana")}


def code(r):
    return r.status_code, r.json()["detail"]["code"]


@pytest.mark.usefixtures("closed")
def test_every_door_is_closed_without_an_invitation(app, browser):
    """Every address of the server, so that a new one cannot be forgotten."""
    free = {("get", "/api/health"), ("get", "/api/account"), ("post", "/api/account/invitation"), ("post", "/api/account/sign-in"),
            ("post", "/api/account/sign-out"), ("post", "/api/account/new-password"), ("post", "/api/account/new-password/whose")}  # fmt: skip
    b, tried = browser(), 0
    for path, methods in app.openapi()["paths"].items():
        for method in methods.keys() - {m for m, p in free if p == path}:
            body = {"email": "someone@example.com", **WHO} if path == "/api/account" else {}
            r = b.request(method, path.replace("{id}", "00000000-0000-0000-0000-000000000000"), json=body)
            assert code(r) == (401, "invitation_needed"), (method, path)
            tried += 1
    assert tried > 15
    assert b.get("/api/account").json() == {"email": None, "name": "", "admitted": False, "admin": False, "words": False, "door": "closed", "contact": ""}


@pytest.mark.usefixtures("closed")
def test_an_invitation_lets_one_person_in_until_they_have_an_account(browser, invitation):
    a = browser()
    assert a.post("/api/account/invitation", json=invitation).json() == {"email": None, "name": "", "admitted": True, "admin": False, "words": False, "door": "closed", "contact": ""}
    e = a.post("/api/evolutions", json={**CHANCE, "shown": [0]}).json()
    # the same link on another device finds what was begun
    b = browser()
    b.post("/api/account/invitation", json=invitation)
    assert [x["id"] for x in b.get("/api/evolutions").json()] == [e["id"]]
    assert a.post("/api/account", json={"email": "ana@example.com", **WHO}).status_code == 201
    c = browser()
    assert code(c.post("/api/account/invitation", json=invitation)) == (409, "invitation_used")
    assert c.post("/api/account/sign-in", json={"email": "ana@example.com", **WHO}).json() == {"email": "ana@example.com", "name": "Someone", "admitted": True, "admin": False, "words": False, "door": "closed", "contact": ""}
    # and one invitation does not open a second account
    assert code(a.post("/api/account", json={"email": "friend@example.com", **WHO})) == (401, "invitation_needed")


@pytest.mark.usefixtures("closed")
def test_an_invitation_spent_by_signing_in_is_not_free_again(browser, member, invitation):
    a = browser()
    a.post("/api/account/invitation", json=invitation)
    a.post("/api/account/sign-in", json={"email": member.email, **WHO})
    assert code(browser().post("/api/account/invitation", json=invitation)) == (409, "invitation_used")


@pytest.mark.usefixtures("closed")
def test_someone_already_in_does_not_spend_an_invitation(browser, member, invitation):
    assert member.post("/api/account/invitation", json=invitation).json()["email"] == member.email
    assert browser().post("/api/account/invitation", json=invitation).status_code == 200


def test_a_made_up_code_is_refused(visitor):
    assert code(visitor.post("/api/account/invitation", json={"code": "made up"})) == (404, "invitation_unknown")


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


@pytest.mark.usefixtures("closed")
def test_only_an_admin_looks_after_the_people(app, admin, browser, invitation):
    a = browser()
    a.post("/api/account/invitation", json=invitation)
    assert not a.get("/api/account").json()["admin"] and admin.get("/api/account").json()["admin"]
    tried = 0
    for path, methods in app.openapi()["paths"].items():
        for method in methods if path.startswith("/api/people") else ():
            assert code(a.request(method, path.replace("{id}", "00000000-0000-0000-0000-000000000000"), json={})) == (403, "admin_only")
            tried += 1
    assert tried == 7


@pytest.mark.usefixtures("closed")
def test_an_admin_invites_and_sees_who_came(admin, browser):
    made = admin.post("/api/people/invitations", json={"name": " Mei "}).json()
    here = lambda: [i for i in admin.get("/api/people").json()["invited"] if i["name"] == "Mei"]
    assert [i["came"] for i in here()] == [False]
    assert made["code"] not in admin.get("/api/people").text  # the link cannot be read again
    m = browser()
    m.post("/api/account/invitation", json=made)
    assert [i["came"] for i in here()] == [True]
    m.post("/api/account", json={"email": "mei@example.com", **WHO})
    assert here() == [] and find(admin, "mei@example.com")["name"] == "Someone"  # what they call themself
    assert admin.post("/api/people/invitations", json={"name": "  "}).status_code == 422


@pytest.mark.usefixtures("closed")
@pytest.mark.parametrize("came", [False, True])
def test_a_withdrawn_invitation_lets_nobody_in(admin, browser, came):
    made = admin.post("/api/people/invitations", json={"name": "Sam"}).json()
    s = browser()
    if came:
        s.post("/api/account/invitation", json=made)
        s.post("/api/evolutions", json={**CHANCE, "shown": [0]})
    [id] = [i["id"] for i in admin.get("/api/people").json()["invited"] if i["name"] == "Sam"]
    assert admin.delete(f"/api/people/invitations/{id}").status_code == 204
    assert s.get("/api/account").json()["admitted"] is False
    assert code(s.post("/api/account/invitation", json=made)) == (404, "invitation_unknown")
    assert code(admin.delete(f"/api/people/invitations/{id}")) == (404, "invitation_unknown")


@pytest.fixture
def lou(admin, browser, picture):
    """Someone with an account, an evolution from a photo, and an image kept."""
    made = admin.post("/api/people/invitations", json={"name": "Lou"}).json()
    b = browser()
    b.link = made
    b.email = f"lou{made['code'][:6].lower().strip('-_')}@example.com"
    b.post("/api/account/invitation", json=made)
    assert b.post("/api/account", json={"email": b.email, **WHO}).status_code == 201
    b.photo = b.post("/api/photos", files={"file": picture()}).json()["id"]
    e = b.post("/api/evolutions", json={"origin": "photo", "photos": [b.photo], "seed": 3, "shown": [0]}).json()
    g = b.post(f"/api/generations/{e['generation']['id']}/breed", json={"chosen": [e["generation"]["images"][0]["id"]]}).json()
    assert b.put("/api/kept", json={"image": g["generation"]["images"][0]["id"], "name": "x"}).status_code == 200
    b.post("/api/evolutions", json={"origin": "kept", "image": g["generation"]["images"][0]["id"], "seed": 3, "shown": [0]})
    return b


@pytest.mark.usefixtures("closed")
def test_someone_suspended_is_out_until_they_are_let_back_in(admin, lou, browser):
    id = find(admin, lou.email)["id"]
    assert admin.patch(f"/api/people/{id}", json={"suspended": True}).status_code == 204
    assert find(admin, lou.email)["suspended"]
    assert code(lou.get("/api/evolutions")) == (401, "invitation_needed")
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (403, "suspended")
    # only someone who knows the password is told so
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, "password": "a wrong one"})) == (401, "wrong_password")
    admin.patch(f"/api/people/{id}", json={"suspended": False})
    assert len(lou.get("/api/evolutions").json()) == 2


@pytest.mark.usefixtures("closed")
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
        for table in ("evolution", "photo", "kept", "choice", "sign_in", "invitation"):
            assert db.scalar(text(f"select count(*) from {table} where person_id = '{id}'")) == 0
    assert code(lou.get("/api/evolutions")) == (401, "invitation_needed")
    assert code(browser().post("/api/account/sign-in", json={"email": lou.email, **WHO})) == (401, "wrong_password")
    assert code(browser().post("/api/account/invitation", json=lou.link)) == (404, "invitation_unknown")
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
