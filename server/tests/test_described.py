# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Creatures written for a description, by the stand-in for Claude. Here the browser's part is only told: it teaches them to walk."""

from datetime import datetime, timedelta, timezone

import claude
import pytest
from test_creatures import born, change
from test_words import refused

pytestmark = pytest.mark.usefixtures("words")
SKIN = "(image (form (noise 2 5)) (light 0.8) (colour (palette form maroon coral linen)))"


def describe(browser, text="a small dragon", creature=None, skin=SKIN):
    shown = creature and {"id": creature["id"], "genes": creature["genes"], "skin": skin}
    r = browser.post("/api/creatures/words", json={"text": text, "creature": shown})
    assert r.status_code == 201, r.text
    return r.json()["id"]


def answer(browser, id):
    r = browser.get(f"/api/creatures/words/{id}")
    assert r.status_code == 200, r.text
    return r.json()


def test_claude_knows_every_gene_of_a_creature_and_the_skins_it_is_shown_can_be_read():
    from app.described import _language

    from imogene_genome import read

    said = _language()
    assert "Write 6 that" in said and "{many}" not in said
    assert all(f"\n- {gene}, " in said for gene in ("length", "sway", "against"))
    examples = [line.split('"skin":"')[1].split('"')[0] for line in said.split("\n") if line.startswith("{") and '"skin":"' in line]
    assert len(examples) == 7 and all(read(f) for f in examples)


def test_a_description_becomes_six_creatures_each_in_a_skin_of_its_own(member):
    a = answer(member, describe(member))
    assert (a["said"], a["writing"], a.get("trouble"), a.get("creature")) == ("a small dragon", False, None, None)
    assert [c["name"] for c in a["creatures"]] == ["Cinder", "Biscuit", "Stretch", "Duchess", "Pounce", "Smudge"]
    assert all(c["line"] and c["genes"]["trunk"]["limbs"] and not {"name", "line", "skin"} & c["genes"].keys() for c in a["creatures"])
    skins = [c["skin"]["image"] for c in a["creatures"]]
    assert len(set(skins)) == 6 and all(a["images"][s]["formula"].startswith("(image ") for s in skins)
    assert member.get("/api/evolutions").json() == [] and member.get("/api/kept").json() == []  # nothing is added to the garden
    first = a["creatures"][0]
    kept = born(member, first["name"], genes=first["genes"], skin=first["skin"])
    assert kept["skin"] == first["skin"]
    assert "cache_control" in claude.asked[0]["system"][0] and "<description>\na small dragon\n" in claude.asked[0]["messages"][0]["content"]


def test_a_change_says_what_it_comes_from_and_keeps_its_skin_unless_told_otherwise(member):
    pip = born(member, "Pip", founder="Pip")
    a = answer(member, describe(member, "make it a heron", pip))
    assert a["creature"] == pip["id"]
    assert "image" in a["creatures"][0]["skin"] and [c["skin"] for c in a["creatures"][1:]] == [{"own": "Blue cells"}] * 5
    said = claude.asked[0]["messages"][0]["content"]
    assert '"name":"Pip","pace":0.7' in said and "<change>\nmake it a heron\n</change>" in said


def test_a_skin_that_cannot_be_read_is_left_to_the_browser(member, monkeypatch):
    monkeypatch.setitem(claude.DESCRIBED, "dragon", [line.replace("(image (form", "(image (shape") for line in claude.DESCRIBED["dragon"]])
    assert not any("skin" in c for c in answer(member, describe(member))["creatures"])
    pip = born(member)
    assert answer(member, describe(member, "a dragon", pip, skin="not a formula"))["creatures"][0]["skin"] == pip["skin"]


@pytest.mark.parametrize("text, trouble", [("nonsense", "described_empty"), ("forbidden", "described_empty"), ("a breakdown", "words_unavailable")])
def test_words_nothing_comes_of(member, text, trouble):
    a = answer(member, describe(member, text))
    assert (a["creatures"], a["writing"], a.get("trouble")) == ([], False, trouble)


def test_one_that_was_never_ended_is_not_waited_for(member):
    from app.db import Sessions
    from app.models import Asking

    id = describe(member)
    with Sessions() as db:
        asking = db.get(Asking, id)
        asking.ended, all_of_them = None, asking.formulas
        db.commit()
        assert answer(member, id)["writing"]
        asking.created = datetime.now(timezone.utc) - timedelta(minutes=10)
        db.commit()
        a = answer(member, id)
        assert (a["writing"], a.get("trouble"), len(a["creatures"])) == (False, None, 6)
        asking.formulas = []
        db.commit()
        assert answer(member, id)["trouble"] == "words_unavailable" and all_of_them


def test_creatures_have_a_limit_of_their_own(member, words, monkeypatch):
    assert words.creatures_a_day == 10
    monkeypatch.setattr(words, "creatures_a_day", 1)
    monkeypatch.setattr(words, "words_a_day", 1)
    describe(member)
    assert refused(member.post("/api/creatures/words", json={"text": "a dragon"})) == (429, "creatures_limit")
    assert member.post("/api/words", json={"text": "coral"}).status_code == 201
    assert refused(member.post("/api/words", json={"text": "coral"})) == (429, "words_limit")


def test_nobody_describes_a_creature_once_the_day_is_spent(member, words, monkeypatch):
    monkeypatch.setattr(words, "claude_a_day", 0)
    assert refused(member.post("/api/creatures/words", json={"text": "a dragon"})) == (429, "claude_limit")


def test_it_is_for_members_and_for_ones_own_creatures(member, browser, visitor):
    assert refused(member.post("/api/creatures/words", json={"text": "  "})) == (422, "described_missing")
    assert member.post("/api/creatures/words", json={"text": "a" * 301}).status_code == 422
    assert visitor.post("/api/creatures/words", json={"text": "a dragon"}).status_code == 401
    other = browser()
    other.post("/api/account", json={"name": "Other", "email": "other-described@example.com", "password": "correct horse"})
    assert refused(other.get(f"/api/creatures/words/{describe(member)}")) == (404, "words_missing")
    pip = born(member)
    shown = {"id": pip["id"], "genes": pip["genes"], "skin": SKIN}
    assert refused(other.post("/api/creatures/words", json={"text": "a dragon", "creature": shown})) == (404, "creature_missing")


def test_what_one_learned_is_remembered_and_the_first_to_say_so_is_right(member, browser):
    id = describe(member)
    told = lambda who, number, genes: who.put(f"/api/creatures/words/{id}/{number}/lesson", json={"genes": genes})  # noqa: E731
    assert not any("lesson" in c for c in answer(member, id)["creatures"])
    learnt = {**answer(member, id)["creatures"][1]["genes"], "pace": 1.25}
    assert [told(member, 1, learnt).status_code, told(member, 2, None).status_code, told(member, 1, None).status_code] == [204] * 3
    assert [c.get("lesson") for c in answer(member, id)["creatures"]] == [None, {"genes": learnt}, {}, None, None, None]
    assert told(member, 0, {"trunk": "x" * 12_000}).status_code == 422
    assert [refused(told(member, n, None)) for n in (-1, 6)] == [(404, "words_missing")] * 2
    other = browser()
    other.post("/api/account", json={"name": "Other", "email": "other-lesson@example.com", "password": "correct horse"})
    assert refused(told(other, 0, None)) == (404, "words_missing")


def test_what_was_asked_of_a_creature_outlives_it(member):
    pip = born(member)
    id = describe(member, "a dragon", pip)
    change(member, pip, kept=False)
    change(member, born(member, "Other"), kept=False)  # the one let go before is then forgotten
    a = answer(member, id)
    assert "creature" not in a and len(a["creatures"]) == 6
