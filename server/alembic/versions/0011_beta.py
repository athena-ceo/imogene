# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The public beta, links to choose a new password, and what Claude costs each day"""

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("person", sa.Column("beta", sa.Boolean(), nullable=False, server_default=sa.false()))
    beta = op.create_table(
        "beta",
        sa.Column("id", sa.Integer(), sa.CheckConstraint("id = 1"), primary_key=True),
        sa.Column("on", sa.Boolean(), nullable=False),
        sa.Column("places", sa.Integer(), nullable=False),
    )
    op.bulk_insert(beta, [{"id": 1, "on": True, "places": 20}])
    op.create_table(
        "new_password",
        sa.Column("code", sa.Text(), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False, unique=True),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_table(
        "spent",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("dollars", sa.Float(), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now(), index=True),
    )


def downgrade() -> None:
    for table in ("spent", "new_password", "beta"):
        op.drop_table(table)
    op.drop_column("person", "beta")
