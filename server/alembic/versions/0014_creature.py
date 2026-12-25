# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Creatures, dressed in images, with their descent"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0014"
down_revision = "0013"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "creature",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False),
        sa.Column("genes", JSONB(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("founder", sa.Text()),
        sa.Column("skin_id", sa.Uuid(), sa.ForeignKey("individual.id", deferrable=True, initially="DEFERRED")),
        sa.Column("own", sa.Text()),
        sa.Column("parent_id", sa.Uuid(), sa.ForeignKey("creature.id", deferrable=True, initially="DEFERRED")),
        sa.Column("other_id", sa.Uuid(), sa.ForeignKey("creature.id", deferrable=True, initially="DEFERRED")),
        sa.Column("kept", sa.DateTime(timezone=True)),
        sa.Column("created", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("person_id", "founder"),
        sa.CheckConstraint("num_nonnulls(skin_id, own) = 1", name="creature_one_skin"),
    )
    for column in ("person_id", "skin_id", "parent_id", "other_id"):
        op.create_index(f"ix_creature_{column}", "creature", [column])


def downgrade() -> None:
    op.drop_table("creature")
