# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Minds. Life begins again on every island: its animals had none, and lived by other laws. The islands and the menageries stay."""

from alembic import op

revision = "0023"
down_revision = "0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("delete from life")


def downgrade() -> None:
    op.execute("delete from life")
