# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Evolutions whose images move"""

import sqlalchemy as sa
from alembic import op

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("evolution", sa.Column("moving", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column("evolution", "moving")
