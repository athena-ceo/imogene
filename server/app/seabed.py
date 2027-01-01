# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone bred of the seaweeds, corals and others that stay in one place under their sea."""

from typing import Annotated

from fastapi import APIRouter, Path
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert

from .account import Admitted, Database, Member
from .island import PLAIN, SEEDS
from .models import Bred

router = APIRouter(prefix="/api/seabed", tags=["seabed"], dependencies=[Admitted])
LONGEST = 500  # births in a line


class Line(BaseModel):
    """The seed of each one that was chosen, from the first of its kind on. The browser grows them all again from these."""

    seeds: list[Annotated[int, Field(ge=0, lt=SEEDS)]] = Field(max_length=LONGEST)


@router.get("")
def seabed(db: Database, person: Member) -> dict[str, list[int]]:
    return {b.kind: b.seeds for b in db.scalars(select(Bred).where(Bred.person_id == person.id))}


@router.put("/{kind}", status_code=204)
def breed(kind: Annotated[str, Path(pattern=PLAIN)], line: Line, db: Database, person: Member) -> None:
    row = insert(Bred).values(person_id=person.id, kind=kind, seeds=line.seeds)
    db.execute(row.on_conflict_do_update(index_elements=["person_id", "kind"], set_={"seeds": line.seeds}))
    db.commit()
