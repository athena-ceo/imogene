# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Wounds. Life begins again on every island: its animals had no such sense, and nothing could hurt them. The islands and the menageries stay."""

from alembic import op

revision = "0024"
down_revision = "0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("delete from life")


def downgrade() -> None:
    op.execute("delete from life")
