# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone breeds on their seabed stays with their account, and is nobody else's."""

from uuid import uuid4


def seabed(browser):
    r = browser.get("/api/seabed")
    assert r.status_code == 200
    return r.json()


def test_a_line_is_kept_birth_by_birth_and_can_go_back(member, browser):
    assert seabed(member) == {}
    for seeds in ([7], [7, 999_999_999], [7], []):
        assert member.put("/api/seabed/kelp", json={"seeds": seeds}).status_code == 204
        assert seabed(member) == {"kelp": seeds}
    member.put("/api/seabed/brain", json={"seeds": [3]})
    assert seabed(member) == {"kelp": [], "brain": [3]}
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"}).status_code == 201
    assert seabed(other) == {}


def test_only_a_line_is_kept(member):
    for kind, seeds in (("kelp", [-1]), ("kelp", [1_000_000_000]), ("kelp", ["a"]), ("kelp", [1] * 501), ("Kelp 2", [1])):
        assert member.put(f"/api/seabed/{kind}", json={"seeds": seeds}).status_code == 422
    assert seabed(member) == {}


def test_it_needs_an_account(browser):
    assert browser().get("/api/seabed").status_code == 401
