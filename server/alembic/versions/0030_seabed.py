# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone breeds of what stays in one place under their sea."""

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB

from alembic import op

revision = "0030"
down_revision = "0029"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "bred",
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("kind", sa.String(), primary_key=True),
        sa.Column("seeds", JSONB(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("bred")
