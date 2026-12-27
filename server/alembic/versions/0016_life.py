# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""The life on someone's island"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0016"
down_revision = "0015"
branch_labels = None
depends_on = None


def _of_a_life(**more: bool) -> sa.Column:
    return sa.Column("person_id", sa.Uuid(), sa.ForeignKey("life.person_id", ondelete="CASCADE"), nullable=False, **more)


def upgrade() -> None:
    op.create_table(
        "life",
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("seed", sa.Integer(), nullable=False),
        sa.Column("country", sa.LargeBinary(), nullable=False),
        sa.Column("begun", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "landing",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        _of_a_life(),
        sa.Column("creature_id", sa.Uuid(), sa.ForeignKey("creature.id", deferrable=True, initially="DEFERRED"), nullable=False),
        sa.Column("line", sa.Integer(), nullable=False),
        sa.Column("at", sa.Integer(), nullable=False),
        sa.Column("x", sa.Float(), nullable=False),
        sa.Column("y", sa.Float(), nullable=False),
        sa.Column("many", sa.Integer(), nullable=False),
        sa.Column("genes", JSONB(), nullable=False),
    )
    for column in ("person_id", "creature_id"):
        op.create_index(f"ix_landing_{column}", "landing", [column])
    op.create_table("chapter", _of_a_life(primary_key=True), sa.Column("tick", sa.Integer(), primary_key=True), sa.Column("page", JSONB(), nullable=False))
    op.create_table("moment", _of_a_life(primary_key=True), sa.Column("tick", sa.Integer(), primary_key=True), sa.Column("state", sa.LargeBinary(), nullable=False))


def downgrade() -> None:
    for table in ("moment", "chapter", "landing", "life"):
        op.drop_table(table)
