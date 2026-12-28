# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Creatures written for a description, one after the other"""

import sqlalchemy as sa
from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("asking", sa.Column("creature_id", sa.Uuid(), sa.ForeignKey("creature.id", ondelete="SET NULL", name="asking_creature_id_fkey"), nullable=True))
    op.add_column("asking", sa.Column("ended", sa.DateTime(timezone=True), nullable=True))
    op.add_column("asking", sa.Column("trouble", sa.String(), nullable=True))


def downgrade() -> None:
    for column in ("trouble", "ended", "creature_id"):
        op.drop_column("asking", column)
