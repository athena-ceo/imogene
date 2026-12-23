# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What people ask for in words, and the generations that grow from it"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "asking",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False),
        sa.Column("said", sa.Text(), nullable=False),
        sa.Column("formulas", JSONB(), nullable=False),
        sa.Column("model", sa.Text()),
        sa.Column("tokens_in", sa.Integer()),
        sa.Column("tokens_out", sa.Integer()),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_asking_person_id", "asking", ["person_id"])
    op.add_column("generation", sa.Column("asking_id", sa.Uuid(), sa.ForeignKey("asking.id", ondelete="SET NULL")))


def downgrade() -> None:
    op.drop_column("generation", "asking_id")
    op.drop_table("asking")
