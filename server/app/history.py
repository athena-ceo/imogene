# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What one member does in Imogene, for the admin to see: only of those who said yes, and only until they take it back. Each step
is one of the few words below. What was made, written or shown is never in it, nor anything that leads there."""

from collections.abc import Iterable
from datetime import datetime, timedelta, timezone
from itertools import groupby
from typing import Literal, get_args

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Person, Step

Shown = Literal["opened", "opened images", "opened creatures", "opened island", "opened life", "opened album", "opened guide", "young", "shared"]  # what only the browser knows of
Done = Literal[
    "joined", "chance", "photo", "formula", "again", "words", "bred", "looked for", "kept", "brought", "pond",
    "described", "kept creature", "dressed", "shaped", "placed", "landed", "home", "portrait",
]  # fmt: skip
Area = Literal["images", "creatures", "island", "life", "album", "guide"]  # the stages of web/src/journey/stages.ts, and what explains them
AREAS: dict[str, Area] = {
    "young": "creatures", "described": "creatures", "kept creature": "creatures", "dressed": "creatures",
    "shaped": "island", "placed": "island", "landed": "life", "home": "life", "portrait": "album",
    **{f"opened {a}": a for a in get_args(Area)},
}  # fmt: skip

PAUSE = timedelta(minutes=30)  # without a step for so long, they come back another time
STEPS_LAST = timedelta(days=365)
VISITS = 200  # shown at most


def now() -> datetime:
    return datetime.now(timezone.utc)


def noted(db: Session, person: Person, what: Done | Shown, why: str | None = None) -> None:
    """Just before what they did is saved, and together with it. The same thing done again at once is one step."""
    if not person.followed:
        return
    # not while they take back their yes, and not after: what is seen here is how it stands now
    yes = db.scalar(select(Person.followed).where(Person.id == person.id).with_for_update(read=True, key_share=True))
    if not yes:
        return
    named = f"{what} {why}" if why else what
    last = db.scalar(select(Step).where(Step.person_id == person.id).order_by(Step.id.desc()).limit(1))
    if last and last.what == named and now() - last.until < PAUSE:
        last.many, last.until = last.many + 1, now()
    else:
        db.add(Step(person_id=person.id, what=named, many=1, since=now(), until=now()))


class Did(BaseModel):
    what: str
    area: Area
    many: int


class Visit(BaseModel):
    since: datetime
    until: datetime
    did: list[Did]
    many: int  # things done


def _visit(steps: list[Step]) -> Visit:
    """A page that was opened is worth a word only where nothing was done there."""
    area = lambda s: AREAS.get(s.what, "images")
    opening = lambda s: s.what.startswith("opened")
    busy = {area(s) for s in steps if not opening(s)}
    once = {s.what: s for s in steps}  # the last time
    told = [s for s in steps if not opening(s) or (s.what != "opened" and area(s) not in busy and once[s.what] is s)] or steps[:1]
    did = []
    for what, same in groupby(told, lambda s: s.what):
        same = list(same)
        did.append(Did(what=what, area=area(same[0]), many=sum(s.many for s in same)))
    return Visit(since=steps[0].since, until=steps[-1].until, did=did, many=sum(d.many for d in did))


def _visits(steps: Iterable[Step]) -> list[Visit]:
    found: list[list[Step]] = []
    for s in steps:
        if found and s.since - found[-1][-1].until < PAUSE:
            found[-1].append(s)
        else:
            found.append([s])
    return [_visit(v) for v in reversed(found)][:VISITS]


class History(BaseModel):
    name: str
    email: str
    joined: datetime
    followed: datetime  # since they said yes
    visits: list[Visit]  # the last one first


def history(db: Session, person: Person) -> History:
    assert person.email and person.followed
    steps = db.scalars(select(Step).where(Step.person_id == person.id).order_by(Step.id))
    return History(name=person.name, email=person.email, joined=person.created, followed=person.followed, visits=_visits(steps))
