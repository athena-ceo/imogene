# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The land that someone chose for their island"""

import sqlalchemy as sa
from alembic import op

revision = "0015"
down_revision = "0014"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "island",
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("seed", sa.Integer(), nullable=False),
        sa.Column("relief", sa.LargeBinary()),
        sa.Column("made", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("island")
