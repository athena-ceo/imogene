# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""How Imogene is used, in numbers: how many did something in a day, and never who. The CNIL asks no consent for that as long as
they name nobody, serve Imogene alone and are not kept too long; the page « Your data » says that it is done."""

from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Any, Literal

from pydantic import BaseModel
from sqlalchemy import func, or_, select, text, union_all, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from . import claude
from .models import Asking, Choice, Creature, Evolution, Generation, Island, Life, Person, Photo, Snapshot, Tally
from .settings import settings

Why = Literal["keep", "photo", "words", "creatures", "island", "garden"]  # what someone wanted that needs an account
WHYS: tuple[Why, ...] = ("keep", "photo", "words", "creatures", "island", "garden")
STEPS = ("opened", "grew", "bred", "asked", "joined")  # of a newcomer, in order
A_FEW = 3  # generations: whoever bred so many was not only passing by


def today() -> date:
    return datetime.now(timezone.utc).date()


def tally(db: Session, what: str, why: Why | None = None) -> None:
    """One more today. With a reason, it counts for that too."""
    row = insert(Tally).values([{"day": today(), "what": w, "many": 1} for w in (what, *([f"{what} {why}"] if why else []))])
    db.execute(row.on_conflict_do_update(index_elements=["day", "what"], set_={"many": Tally.many + 1}))


def came(db: Session, person: Person) -> None:
    """Remembers the day, and counts them once in it, however many requests arrive together."""
    before = person.seen
    if before >= today():
        return
    first = db.execute(update(Person).where(Person.id == person.id, Person.seen < today()).values(seen=today()))
    if first.rowcount:
        tally(db, "members" if person.email else "guests")
        if person.email is None and before == person.created.astimezone(timezone.utc).date():
            tally(db, "back")
    db.commit()


def grew(db: Session, person: Person) -> None:
    """After a visitor's evolution began or went on. What a formula gives first was not bred yet."""
    if person.email:
        return
    mine = select(func.count()).select_from(Generation).join(Evolution).where(Evolution.person_id == person.id)
    bred = mine.where(Generation.parent_id.is_not(None), or_(Evolution.origin != "formula", Generation.place > 1))
    begun = select(func.count()).select_from(Evolution).where(Evolution.person_id == person.id, Evolution.removed.is_(None))
    many = db.scalar(bred) or 0
    if many == 0 and db.scalar(begun) == 1:
        tally(db, "grew")
    elif many == A_FEW:
        tally(db, "bred")


class Day(BaseModel):
    day: date
    guests: int
    members: int


class Reason(BaseModel):
    why: Why
    asked: int
    joined: int


class Activity(BaseModel):
    steps: dict[str, int]
    back: int  # visitors who came again on another day
    days: list[Day]
    reasons: list[Reason]
    members: int  # who came in these days
    made: dict[str, int]  # how many of them made something of each sort
    guests: int  # whose work is kept now
    size: int  # of the database, in bytes
    spent: float  # on Claude over the last day, in dollars, and the most that may be
    limit: float


# what each sort of thing leaves behind, and when
MADE: dict[str, tuple[Any, Any]] = {
    "images": (Choice.person_id, Choice.created),
    "creatures": (Creature.person_id, Creature.created),
    "photos": (Photo.person_id, Photo.created),
    "words": (Asking.person_id, Asking.created),
    "islands": (Island.person_id, Island.made),
    "lives": (Life.person_id, Life.begun),
    "portraits": (Snapshot.person_id, Snapshot.created),
}
SAID = ("formulas", "creatures", "criteria")  # what people ask in words; the rest Imogene asks by itself


def activity(db: Session, days: int | None) -> Activity:
    first = db.scalar(select(func.min(Tally.day))) or today()
    since = max(first, today() - timedelta(days=days - 1)) if days else first
    many: dict[str, int] = defaultdict(int)
    each: dict[date, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for t in db.scalars(select(Tally).where(Tally.day >= since)):
        many[t.what] += t.many
        each[t.day][t.what] = t.many
    member = Person.email.is_not(None)
    parts = []
    for sort, (who, when) in MADE.items():
        part = select(text(f"'{sort}' as sort"), func.count(who.distinct()).label("n")).join(Person, Person.id == who)
        parts.append(part.where(member, when >= since, *([Asking.kind.in_(SAID)] if sort == "words" else [])))
    made = {sort: n for sort, n in db.execute(union_all(*parts))}
    people = select(func.count()).select_from(Person)
    return Activity(
        steps={s: many[s] for s in STEPS},
        back=many["back"],
        days=[Day(day=d, guests=each[d]["guests"], members=each[d]["members"]) for d in (since + timedelta(days=n) for n in range((today() - since).days + 1))],
        reasons=[Reason(why=w, asked=many[f"asked {w}"], joined=many[f"joined {w}"]) for w in WHYS],
        members=db.scalar(people.where(member, Person.seen >= since)) or 0,
        made={sort: made.get(sort, 0) for sort in MADE},
        guests=db.scalar(people.where(~member)) or 0,
        spent=claude.spent(db),
        limit=settings.claude_a_day,
        size=db.scalar(text("select pg_database_size(current_database())")) or 0,
    )
