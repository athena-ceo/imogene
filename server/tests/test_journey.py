# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The page where Imogene opens shows the latest of what someone has made, and only what is theirs."""

from uuid import uuid4

from test_creatures import born, change, first_image
from test_evolutions import begin
from test_life import come, home, live, wear


def journey(browser):
    r = browser.get("/api/journey")
    assert r.status_code == 200, r.text
    return r.json()


def keep(browser, image, name="Low tide"):
    return browser.put("/api/kept", json={"image": image, "name": name}).json()["kept"]


NOTHING = {"kept": 0, "shaped": False, "alive": False, "homes": 0, "portraits": 0}


def test_nothing_is_there_before_anything_is_made(browser, member):
    assert journey(browser()) == NOTHING == journey(member)


def test_a_visitor_goes_on_from_the_last_image_they_grew(browser):
    visitor = browser()
    begin(visitor, origin="chance")
    _, last = begin(visitor, origin="chance")
    found = journey(visitor)
    shown = next(i for i in last["generation"]["images"] if i["shown"] == 0)
    assert (found["image"]["id"], found["image"]["evolution"], found["kept"]) == (shown["id"], last["id"], 0)
    assert visitor.delete(f"/api/evolutions/{last['id']}").status_code == 204
    assert journey(visitor)["image"]["evolution"] != last["id"]


def test_the_last_image_kept_comes_before_those_grown_since(member):
    first, second = first_image(member), first_image(member)
    keep(member, second)
    kept = keep(member, first)
    first_image(member)
    found = journey(member)
    assert (found["image"]["id"], found["kept"]) == (first, 2)
    member.delete(f"/api/kept/{kept}")
    assert (journey(member)["image"]["id"], journey(member)["kept"]) == (second, 1)


def test_a_creature_is_ones_own_once_dressed_or_bred_and_one_that_is_dressed_comes_first(member):
    pip = born(member, "Pip", founder="Pip")
    assert "creature" not in journey(member)  # it only had young, as anyone's could
    child = born(member, "Pip 2", parents=[pip["id"]])
    assert journey(member)["creature"] == child | {"wears": "", "photo": False}
    image = first_image(member)
    keep(member, image, "Old moss")
    change(member, pip, skin={"image": image})
    found = journey(member)["creature"]
    assert (found["name"], found["skin"], found["wears"]) == ("Pip", {"image": image}, "Old moss")
    change(member, pip, kept=False)
    assert journey(member)["creature"]["name"] == "Pip 2"


def test_a_photo_worn_as_it_is_is_no_image_they_grew(member, picture):
    photo = member.post("/api/photos", files={"file": picture(60, 40)}).json()["id"]
    plain = member.put(f"/api/photos/{photo}/kept").json()["id"]
    assert journey(member) == NOTHING
    change(member, born(member, "Pip", founder="Pip"), skin={"image": plain})
    found = journey(member)
    assert (found["creature"]["wears"], found["creature"]["photo"], found["kept"]) == ("", True, 0)


def test_an_island_counts_once_its_land_was_chosen(member):
    member.put("/api/island/sky", json={"own": "shell"})
    assert not journey(member)["shaped"]
    member.put("/api/island", json={"seed": 7})
    assert journey(member)["shaped"] and not journey(member)["alive"]
    come(member, [born(member)])
    assert journey(member)["alive"]


def test_what_someone_made_is_nobody_elses(member, browser):
    keep(member, first_image(member))
    born(member)
    other = browser()
    assert other.post("/api/account", json={"name": "Other", "email": f"{uuid4()}@example.com", "password": "correct horse"}).status_code == 201
    assert journey(other) == NOTHING


def lead(**many):
    """A page in which most of each family are of such a kind."""
    return {"census": {"skins": {str(k): {"kind": int(kind[1:]), "many": n} for k, (kind, n) in enumerate(many.items())}}}


def test_the_largest_family_with_a_new_pattern_is_told_until_that_came_home(member):
    image = first_image(member)
    keep(member, image, "Maze")
    a, b = born(member, "Longneck", founder="Longneck", skin={"image": image}), born(member, "Blue twig", skin={"own": "Scales"})
    come(member, [a, b])
    live(member, 1000, known=2, **lead(k1=20, k2=30))
    assert "changed" not in journey(member)  # they wear what they came in
    wear(member, 3, known=2, line=1)
    wear(member, 4, known=2, line=2)
    live(member, 2000, known=2, **lead(k3=40, k4=9))
    assert journey(member)["changed"] == {"line": 1, "name": "Longneck", "founder": "Longneck", "skin": {"image": image}, "wears": "Maze"}
    dune = home(member, 3).json()["image"]
    found = journey(member)
    assert found["changed"] == {"line": 2, "name": "Blue twig", "skin": {"own": "Scales"}, "wears": ""}
    assert (found["home"]["id"], found["homes"], found["image"]["id"]) == (dune, 1, dune)
    home(member, 4)
    assert "changed" not in journey(member) and journey(member)["homes"] == 2


def test_a_pattern_that_was_let_go_is_no_longer_told(member):
    come(member, [born(member)])
    wear(member, 2)
    home(member, 2)
    [kept] = member.get("/api/kept").json()
    member.delete(f"/api/kept/{kept['kept']}")
    assert journey(member)["homes"] == 0 and "home" not in journey(member)
