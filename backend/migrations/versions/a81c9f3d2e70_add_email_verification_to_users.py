"""Add email verification fields to users."""

from alembic import op
import sqlalchemy as sa


revision = "a81c9f3d2e70"
down_revision = "35e72ce28237"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Keep existing users verified so their accounts continue working.
    op.add_column(
        "users",
        sa.Column(
            "is_verified",
            sa.Boolean(),
            server_default=sa.true(),
            nullable=False,
        ),
    )

    op.add_column(
        "users",
        sa.Column(
            "verification_token_hash",
            sa.String(length=255),
            nullable=True,
        ),
    )

    op.add_column(
        "users",
        sa.Column(
            "verification_expires_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    # New users must be unverified by default.
    op.alter_column(
        "users",
        "is_verified",
        existing_type=sa.Boolean(),
        existing_nullable=False,
        server_default=sa.false(),
    )


def downgrade() -> None:
    op.drop_column("users", "verification_expires_at")
    op.drop_column("users", "verification_token_hash")
    op.drop_column("users", "is_verified")