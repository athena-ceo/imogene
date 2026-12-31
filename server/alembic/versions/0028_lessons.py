# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What the creatures written for a description learned, so that they need not learn again"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0028"
down_revision = "0027"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("asking", sa.Column("lessons", JSONB(), server_default="{}", nullable=False))


def downgrade() -> None:
    op.drop_column("asking", "lessons")
