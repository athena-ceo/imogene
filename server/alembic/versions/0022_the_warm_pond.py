# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The warm pond: parts of images that go on living in others, and how many of them an evolution meets."""

import sqlalchemy as sa
from alembic import op

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "symbiont",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("formula", sa.Text(), nullable=False),
        sa.Column("look", sa.Text(), nullable=False),
        sa.Column("image_id", sa.Uuid(), sa.ForeignKey("individual.id", ondelete="SET NULL"), index=True),
        sa.Column("why", sa.Text(), nullable=False),
        sa.Column("images", sa.Integer(), nullable=False),
        sa.Column("evolutions", sa.Integer(), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("gone", sa.DateTime(timezone=True)),
    )
    op.add_column("person", sa.Column("stirred", sa.DateTime(timezone=True)))
    # those that began before there was a pond go on without it
    op.add_column("evolution", sa.Column("pond", sa.Text(), nullable=False, server_default="none"))


def downgrade() -> None:
    op.drop_column("evolution", "pond")
    op.drop_column("person", "stirred")
    op.drop_table("symbiont")
