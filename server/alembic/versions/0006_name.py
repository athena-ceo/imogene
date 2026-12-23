# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What people like to be called; until they say, what their invitation called them"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("person", sa.Column("name", sa.String(), nullable=False, server_default=""))
    op.execute("update person set name = i.note from invitation i where i.person_id = person.id and person.email is not null")


def downgrade() -> None:
    op.drop_column("person", "name")
