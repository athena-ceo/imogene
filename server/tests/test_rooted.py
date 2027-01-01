# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone breeds of what stays in one place stays with their account, and is nobody else's."""

from uuid import uuid4


def rooted(browser):
    r = browser.get("/api/rooted")
    assert r.status_code == 200
    return r.json()


def test_a_line_is_kept_birth_by_birth_and_can_go_back(member, browser):
    assert rooted(member) == {}
    for births in ([7], [7, 999_999_999], [7], []):
        assert member.put("/api/rooted/kelp", json={"births": births}).status_code == 204
        assert rooted(member) == {"kelp": births}
    member.put("/api/rooted/brain", json={"births": [3]})
    assert rooted(member) == {"kelp": [], "brain": [3]}
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"}).status_code == 201
    assert rooted(other) == {}


def test_only_a_line_is_kept(member):
    for kind, births in (("kelp", [-1]), ("kelp", [1_000_000_000]), ("kelp", ["a"]), ("kelp", [1] * 501), ("Kelp 2", [1])):
        assert member.put(f"/api/rooted/{kind}", json={"births": births}).status_code == 422
    assert rooted(member) == {}


MATE = {"kind": "bells", "genes": {"stem": {"tall": 2.0000000000000004, "stout": 0.028}}, "colours": {"leaf": [0.36, 0.42, 1]}, "seed": 73}


def test_a_cross_keeps_its_mate_to_the_last_digit(member):
    births = [7, {"seed": 8, "mate": MATE}, 9]
    assert member.put("/api/rooted/palm", json={"births": births}).status_code == 204
    assert rooted(member) == {"palm": births}


def test_a_mate_is_a_plant_and_nothing_else(member):
    for wrong in ({"kind": "No 1"}, {"genes": {"stem": 3}}, {"genes": {"stem": {"tall": "high"}}}, {"genes": {"stem": {f"g{'a' * n}": 1 for n in range(41)}}}, {"colours": {"leaf": [0.1, 2, 0.3]}}, {"seed": -1}, {"more": 1}):
        r = member.put("/api/rooted/palm", json={"births": [{"seed": 8, "mate": MATE | wrong}]})
        assert r.status_code == 422, wrong
    assert rooted(member) == {}


def test_it_needs_an_account(browser):
    assert browser().get("/api/rooted").status_code == 401
