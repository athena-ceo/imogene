# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""An evolution can grow from two photos"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("evolution", sa.Column("photo2_id", sa.Uuid()))
    op.create_foreign_key("evolution_photo2_id_fkey", "evolution", "photo", ["photo2_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    op.drop_column("evolution", "photo2_id")
