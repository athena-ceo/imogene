# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What someone is writing in the playground, step by step"""

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "draft",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("photo_id", sa.Uuid(), sa.ForeignKey("photo.id", ondelete="SET NULL")),
        sa.Column("photo2_id", sa.Uuid(), sa.ForeignKey("photo.id", ondelete="SET NULL")),
        sa.Column("image_id", sa.Uuid(), sa.ForeignKey("individual.id", ondelete="SET NULL")),
        sa.Column("created", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )
    op.create_index("ix_draft_person_id", "draft", ["person_id"])


def downgrade() -> None:
    op.drop_table("draft")
