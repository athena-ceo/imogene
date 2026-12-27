# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Creatures have knees, a mouth and a sense of balance: those kept before begin without knees or balance"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0017"
down_revision = "0016"
branch_labels = None
depends_on = None

creature = sa.table("creature", sa.column("id", sa.Uuid()), sa.column("genes", JSONB()))


def _part(part: dict) -> dict:
    limbs = [{**limb, "part": _part(limb["part"])} for limb in part.get("limbs", [])]
    return {"joints": 0, "bend": 0, **part, "limbs": limbs}


def complete(genes: dict) -> dict:
    return {"mouth": {"wide": 0.5, "round": 0, "bite": 0.3}, "balance": 0, "pupil": 0, **genes, "trunk": _part(genes["trunk"])}


def upgrade() -> None:
    db = op.get_bind()
    for id, genes in db.execute(sa.select(creature.c.id, creature.c.genes)).all():
        db.execute(creature.update().where(creature.c.id == id).values(genes=complete(genes)))


def downgrade() -> None:
    pass  # what an older version does not know of, it does not read
