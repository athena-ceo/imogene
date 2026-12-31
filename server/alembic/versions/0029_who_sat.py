# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A portrait says who sat for it. Those already taken cannot: nothing told it."""

import sqlalchemy as sa

from alembic import op

revision = "0029"
down_revision = "0028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("snapshot", sa.Column("sitter_id", sa.Uuid(), sa.ForeignKey("creature.id", ondelete="SET NULL"), nullable=True))
    op.create_index("ix_snapshot_sitter_id", "snapshot", ["sitter_id"])


def downgrade() -> None:
    op.drop_column("snapshot", "sitter_id")
