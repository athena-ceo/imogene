# Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
"""What each creature wore when it came ashore, whatever it wears since, and the images that came home from the island."""

import sqlalchemy as sa
from alembic import op

revision = "0021"
down_revision = "0020"
branch_labels = None
depends_on = None


def _skin() -> tuple[sa.Column, sa.Column]:
    return (
        sa.Column("skin_id", sa.Uuid(), sa.ForeignKey("individual.id", deferrable=True, initially="DEFERRED")),
        sa.Column("own", sa.String()),
    )


def upgrade() -> None:
    for column in _skin():
        op.add_column("landing", column)
    op.execute("update landing set skin_id = creature.skin_id, own = creature.own from creature where creature.id = landing.creature_id")
    op.create_check_constraint("landing_skin", "landing", "(skin_id is null) <> (own is null)")
    op.create_table(
        "homecoming",
        sa.Column("image_id", sa.Uuid(), sa.ForeignKey("individual.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("person_id", sa.Uuid(), sa.ForeignKey("person.id", ondelete="CASCADE"), nullable=False, index=True),
        sa.Column("creature_id", sa.Uuid(), sa.ForeignKey("creature.id", deferrable=True, initially="DEFERRED"), nullable=False, index=True),
        *_skin(),
        sa.Column("generations", sa.Integer(), nullable=False),
        sa.Column("hunts", sa.Boolean(), nullable=False),
        sa.Column("created", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint("(skin_id is null) <> (own is null)", name="homecoming_skin"),
    )


def downgrade() -> None:
    op.drop_table("homecoming")
    op.drop_constraint("landing_skin", "landing")
    op.drop_column("landing", "own")
    op.drop_column("landing", "skin_id")
