# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
from io import BytesIO

import pytest
from PIL import Image

WHO = {"name": " Ada ", "email": "Ada@Example.com", "password": "correct horse"}


def test_an_account_can_be_opened_left_and_returned_to(browser):
    a = browser()
    assert a.get("/api/account").json() == {"email": None, "name": "", "admin": False, "followed": False, "words": False, "door": "open", "contact": ""}
    assert a.post("/api/account", json=WHO).json() == {"email": "ada@example.com", "name": "Ada", "admin": False, "followed": False, "words": False, "door": "open", "contact": ""}
    assert a.get("/api/account").json() == {"email": "ada@example.com", "name": "Ada", "admin": False, "followed": False, "words": False, "door": "open", "contact": ""}
    assert a.post("/api/account/sign-out").status_code == 204
    assert a.get("/api/account").json() == {"email": None, "name": "", "admin": False, "followed": False, "words": False, "door": "open", "contact": ""}
    b = browser()
    assert b.post("/api/account/sign-in", json={**WHO, "email": "ada@example.com"}).status_code == 200
    assert b.get("/api/account").json() == {"email": "ada@example.com", "name": "Ada", "admin": False, "followed": False, "words": False, "door": "open", "contact": ""}


def test_signing_out_ends_the_session_on_the_server(member):
    cookie = dict(member.cookies)
    member.post("/api/account/sign-out")
    member.cookies.update(cookie)
    assert member.get("/api/account").json() == {"email": None, "name": "", "admin": False, "followed": False, "words": False, "door": "open", "contact": ""}


def test_a_password_of_eight_characters_is_enough(browser):
    assert browser().post("/api/account", json={"name": "Someone", "email": "eight@example.com", "password": "8 chars!"}).status_code == 201


@pytest.mark.parametrize(
    "who, status, code",
    [
        ({"name": "  ", "email": "new@example.com", "password": "correct horse"}, 422, "name_missing"),
        ({"name": "Someone", "email": "short@example.com", "password": "7 chars"}, 422, "password_short"),
        ({"name": "Someone", "email": "taken@example.com", "password": "correct horse"}, 409, "email_taken"),
    ],
)
def test_accounts_that_cannot_be_opened(browser, who, status, code):
    browser().post("/api/account", json={"name": "Someone", "email": "Taken@example.com", "password": "correct horse"})
    r = browser().post("/api/account", json=who)
    assert (r.status_code, r.json()["detail"]["code"]) == (status, code)


def test_a_wrong_password_and_an_unknown_address_look_the_same(browser, member):
    b = browser()
    wrong = b.post("/api/account/sign-in", json={"email": member.email, "password": "wrong"})
    unknown = b.post("/api/account/sign-in", json={"email": "nobody@example.com", "password": "wrong"})
    assert (wrong.status_code, wrong.json()) == (unknown.status_code, unknown.json()) == (401, {"detail": {"code": "wrong_password"}})


def test_guessing_is_stopped(browser, member):
    b = browser()
    ask = lambda password: b.post("/api/account/sign-in", json={"email": member.email, "password": password}).status_code
    assert [ask("wrong") for _ in range(9)] == [401] * 8 + [429]
    assert ask("correct horse") == 429


def test_the_cookie_is_out_of_reach_of_scripts_and_other_sites(browser):
    header = browser().post("/api/account", json={"name": "Someone", **WHO, "email": "cookie@example.com"}).headers["set-cookie"].lower()
    assert "httponly" in header and "secure" in header and "samesite=lax" in header


def test_what_a_visitor_made_comes_along_when_they_sign_in(browser, member):
    b = browser()
    begun = b.post("/api/evolutions", json={"origin": "chance", "seed": 7, "shown": [0]}).json()
    b.post("/api/account/sign-in", json={"email": member.email, "password": "correct horse"})
    assert [e["id"] for e in b.get("/api/evolutions").json()] == [begun["id"]]
    assert [e["id"] for e in member.get("/api/evolutions").json()] == [begun["id"]]


@pytest.mark.parametrize("format", ["JPEG", "PNG", "WEBP", "TIFF"])
def test_a_photo_arrives_upright_and_without_its_secrets(member, picture, format):
    sent = picture(60, 40, format, turned=True)
    photo = member.post("/api/photos", files={"file": sent}).json()
    assert (photo["width"], photo["height"]) == (40, 60)
    got = member.get(f"/api/photos/{photo['id']}")
    assert "private" in got.headers["cache-control"]
    assert b"SecretCamera" in sent and b"SecretCamera" not in got.content
    assert not Image.open(BytesIO(got.content)).getexif()
    assert member.get("/api/photos").json()[0] == photo


def test_a_huge_photo_is_made_smaller(member, picture):
    photo = member.post("/api/photos", files={"file": picture(6000, 3000)}).json()
    assert (photo["width"], photo["height"]) == (4096, 2048)


@pytest.mark.parametrize("content", [b"", b"hello", b"<svg xmlns='http://www.w3.org/2000/svg'/>", b"\xff\xd8\xff\xe0 broken"])
def test_what_is_not_a_photo_is_refused(member, content):
    r = member.post("/api/photos", files={"file": ("x.jpg", content)})
    assert (r.status_code, r.json()["detail"]["code"]) == (415, "photo_unreadable")


def test_health(visitor):
    assert visitor.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/api/account", "/api/account/sign-in"])
@pytest.mark.parametrize("email", ["", "ada", "ada@", "ada@example", "a b@example.com"])
def test_a_mistyped_address_is_explained(visitor, path, email):
    r = visitor.post(path, json={"name": "Someone", "email": email, "password": "correct horse"})
    assert (r.status_code, r.json()["detail"]["code"]) == (422, "email_wrong")


def test_one_can_change_the_name_one_goes_by(member, visitor):
    assert member.patch("/api/account", json={"name": " Zoé "}).json()["name"] == "Zoé"
    assert member.get("/api/account").json()["name"] == "Zoé"
    assert member.patch("/api/account", json={"name": " "}).json()["detail"]["code"] == "name_missing"
    assert visitor.patch("/api/account", json={"name": "Nobody"}).status_code in (401, 403)
