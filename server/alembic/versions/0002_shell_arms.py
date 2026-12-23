# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""A shell says how many arms it has: those already drawn had one"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(r"update individual set formula = regexp_replace(formula, '\(shell ([^ ()]+) ([^ ()]+)\)', '(shell \1 \2 1)', 'g') where formula like '%(shell %'")


def downgrade() -> None:
    op.execute(r"update individual set formula = regexp_replace(formula, '\(shell ([^ ()]+) ([^ ()]+) [^ ()]+\)', '(shell \1 \2)', 'g') where formula like '%(shell %'")
