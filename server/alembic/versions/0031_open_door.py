# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Anyone plays, and anyone may open an account: no more invitations, nor places in a beta. What happens in a day is counted."""

import sqlalchemy as sa
from alembic import op

revision = "0031"
down_revision = "0030"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_table("invitation")
    op.drop_table("beta")
    op.drop_column("person", "beta")
    # whoever has no account yet has all the days of a new visitor from now on
    op.add_column("person", sa.Column("seen", sa.Date(), nullable=False, server_default=sa.func.current_date()))
    door = op.create_table(
        "door",
        sa.Column("id", sa.Integer(), sa.CheckConstraint("id = 1"), primary_key=True),
        sa.Column("open", sa.Boolean(), nullable=False),
    )
    op.bulk_insert(door, [{"id": 1, "open": True}])
    op.create_table(
        "tally",
        sa.Column("day", sa.Date(), primary_key=True),
        sa.Column("what", sa.Text(), primary_key=True),
        sa.Column("many", sa.Integer(), nullable=False),
    )


def downgrade() -> None:
    for table in ("tally", "door"):
        op.drop_table(table)
    op.drop_column("person", "seen")
    op.add_column("person", sa.Column("beta", sa.Boolean(), nullable=False, server_default=sa.false()))
    beta = op.create_table(
        "beta",
        sa.Column("id", sa.Integer(), sa.CheckConstraint("id = 1"), primary_key=True),
        sa.Column("on", sa.Boolean(), nullable=False),
        sa.Column("places", sa.Integer(), nullable=False),
    )
    op.bulk_insert(beta, [{"id": 1, "on": True, "places": 20}])
    op.create_table(
        "invitation",
        sa.Column("code", sa.Text(), primary_key=True),
        sa.Column("note", sa.Text(), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="SET NULL")),
    )
