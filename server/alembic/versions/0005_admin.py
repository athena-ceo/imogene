# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""Someone who looks after the people, and people shut out for a while"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

# a person's images descend from one another: whether anything is left without its parent is asked once all are gone
DESCENT = (("parentage", "parent_id"), ("generation", "parent_id"), ("kept", "individual_id"))


def upgrade() -> None:
    op.add_column("person", sa.Column("admin", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("person", sa.Column("suspended", sa.DateTime(timezone=True)))
    for table, column in DESCENT:
        op.execute(f"alter table {table} alter constraint {table}_{column}_fkey deferrable initially deferred")


def downgrade() -> None:
    for table, column in DESCENT:
        op.execute(f"alter table {table} alter constraint {table}_{column}_fkey not deferrable")
    op.drop_column("person", "suspended")
    op.drop_column("person", "admin")
