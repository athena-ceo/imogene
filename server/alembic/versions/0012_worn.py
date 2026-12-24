# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What people chose for the places of their island"""

import sqlalchemy as sa
from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "worn",
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("place", sa.Text(), primary_key=True),
        sa.Column("kept_id", sa.Uuid(), sa.ForeignKey("kept.id", ondelete="CASCADE"), nullable=False, index=True),
    )


def downgrade() -> None:
    op.drop_table("worn")
