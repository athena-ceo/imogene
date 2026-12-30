# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Living reefs. Life begins again on every island: they are part of its history. The islands and the menageries stay."""

from alembic import op

revision = "0025"
down_revision = "0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("delete from life")


def downgrade() -> None:
    op.execute("delete from life")
