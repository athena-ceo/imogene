# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""One pond for images, bodies and minds: body shapes and behaviours wait there too, and creatures come ashore with a mind."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("symbiont", sa.Column("sort", sa.Text(), nullable=False, server_default="pattern"))
    op.add_column("symbiont", sa.Column("urge", sa.Text(), nullable=False, server_default=""))
    op.add_column("symbiont", sa.Column("creature_id", sa.Uuid(), sa.ForeignKey("creature.id", ondelete="SET NULL")))
    op.create_index("ix_symbiont_creature_id", "symbiont", ["creature_id"])
    op.add_column("individual", sa.Column("taken", JSONB(), nullable=False, server_default="[]"))
    op.add_column("landing", sa.Column("mind", JSONB()))


def downgrade() -> None:
    op.drop_column("landing", "mind")
    op.drop_column("individual", "taken")
    op.execute("delete from symbiont where sort != 'pattern'")
    op.drop_index("ix_symbiont_creature_id", "symbiont")
    for column in ("creature_id", "urge", "sort"):
        op.drop_column("symbiont", column)
