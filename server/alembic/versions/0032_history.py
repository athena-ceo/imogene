# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What a member does, step by step, for those who say that it may be seen."""

import sqlalchemy as sa
from alembic import op

revision = "0032"
down_revision = "0031"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("person", sa.Column("followed", sa.DateTime(timezone=True)))
    op.create_table(
        "step",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False),
        sa.Column("what", sa.Text(), nullable=False),
        sa.Column("many", sa.Integer(), nullable=False),
        sa.Column("since", sa.DateTime(timezone=True), nullable=False),
        sa.Column("until", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("step_person", "step", ["person_id", "id"])


def downgrade() -> None:
    op.drop_table("step")
    op.drop_column("person", "followed")
