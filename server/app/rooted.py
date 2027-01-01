# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone bred of what stays in one place: the seaweeds and corals under their sea, and the plants of their meadow."""

from typing import Annotated

from fastapi import APIRouter, Path
from pydantic import BaseModel, ConfigDict, Field, FiniteFloat
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from .account import Database, Member
from .island import PLAIN, SEEDS
from .models import Bred

router = APIRouter(prefix="/api/rooted", tags=["rooted"])
LONGEST = 500  # births in a line
Name = Annotated[str, Field(pattern=PLAIN)]
Seed = Annotated[int, Field(ge=0, lt=SEEDS)]
Share = Annotated[float, Field(ge=0, le=1)]


class Mate(BaseModel):
    """The other parent as it was that day, since its own line goes on. Only the browser knows what its genes mean."""

    model_config = ConfigDict(extra="forbid")
    kind: Name
    genes: dict[Name, Annotated[dict[Name, FiniteFloat], Field(max_length=40)]] = Field(max_length=10)
    colours: dict[Name, tuple[Share, Share, Share]] = Field(max_length=10)
    seed: Seed


class Cross(BaseModel):
    model_config = ConfigDict(extra="forbid")
    seed: Seed
    mate: Mate


class Line(BaseModel):
    """The birth of each one that was chosen, from the first of its kind on: its seed, and the mate if there was one. The
    browser grows them all again from these."""

    births: list[Seed | Cross] = Field(max_length=LONGEST)


@router.get("")
def rooted(db: Database, person: Member) -> dict[str, list]:
    return {b.kind: b.births for b in db.scalars(select(Bred).where(Bred.person_id == person.id))}


@router.put("/{kind}", status_code=204)
def breed(kind: Annotated[str, Path(pattern=PLAIN)], line: Line, db: Database, person: Member) -> None:
    births = line.model_dump()["births"]
    row = insert(Bred).values(person_id=person.id, kind=kind, births=births)
    db.execute(row.on_conflict_do_update(index_elements=["person_id", "kind"], set_={Bred.births: births}))
    db.commit()
