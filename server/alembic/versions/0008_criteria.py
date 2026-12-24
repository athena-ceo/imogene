# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone looks for in an evolution"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("evolution", sa.Column("look_for", sa.Text(), nullable=False, server_default=""))
    op.add_column("evolution", sa.Column("criteria", JSONB(), nullable=False, server_default="[]"))
    op.add_column("evolution", sa.Column("photo_seen", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("asking", sa.Column("kind", sa.Text(), nullable=False, server_default="formulas"))


def downgrade() -> None:
    op.drop_column("asking", "kind")
    op.drop_column("evolution", "photo_seen")
    op.drop_column("evolution", "criteria")
    op.drop_column("evolution", "look_for")
