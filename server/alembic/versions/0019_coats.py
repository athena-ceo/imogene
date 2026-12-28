# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Coats with a pattern, and an image for each kind of animal. Life begins again on every island: its animals had fewer genes.
The islands and the menageries stay."""

import sqlalchemy as sa
from alembic import op

revision = "0019"
down_revision = "0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("delete from life")
    op.create_table(
        "coat",
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("life.person_id", ondelete="CASCADE"), primary_key=True),
        sa.Column("kind", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("line", sa.Integer(), nullable=False),
        sa.Column("since", sa.Integer(), nullable=False),
        sa.Column("formula", sa.String(), nullable=False),
        sa.Column("image_id", sa.Uuid(), sa.ForeignKey("individual.id", deferrable=True, initially="DEFERRED")),
    )


def downgrade() -> None:
    op.drop_table("coat")
    op.execute("delete from life")
