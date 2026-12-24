# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A place of an island can wear one of Imogene's own images"""

import sqlalchemy as sa
from alembic import op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("worn", sa.Column("own", sa.Text()))
    op.alter_column("worn", "kept_id", nullable=True)
    op.create_check_constraint("worn_one", "worn", "num_nonnulls(kept_id, own) = 1")


def downgrade() -> None:
    op.drop_constraint("worn_one", "worn")
    op.execute("delete from worn where kept_id is null")
    op.alter_column("worn", "kept_id", nullable=False)
    op.drop_column("worn", "own")
