# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Body plans. Life begins again on every island: its animals branch off in another way, so their history could not be lived again. The islands and the
menageries stay."""

from alembic import op

revision = "0027"
down_revision = "0026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("delete from life")


def downgrade() -> None:
    op.execute("delete from life")
