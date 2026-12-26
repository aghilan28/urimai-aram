"""Household phone + Aadhaar last-4 identity linking columns.

Revision ID: 0007_household_aadhaar_linking
Revises: 0006_phase7_facts
Create Date: 2026-12-19 16:45:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0007_household_aadhaar_linking"
down_revision = "0006_phase7_facts"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("household_members", sa.Column("aadhaar_last4", sa.String(length=4), nullable=True))
    op.add_column("household_members", sa.Column("social_category", sa.String(length=20), nullable=True))
    op.add_column(
        "household_members",
        sa.Column("invitation_status", sa.String(length=20), nullable=False, server_default="none"),
    )
    op.create_index(
        "ix_household_members_phone_aadhaar",
        "household_members",
        ["phone", "aadhaar_last4"],
    )
    op.create_index(
        "uq_household_member_active_user",
        "household_members",
        ["household_id", "user_id"],
        unique=True,
        postgresql_where=sa.text("user_id IS NOT NULL"),
        sqlite_where=sa.text("user_id IS NOT NULL"),
    )
    op.create_index(
        "uq_household_member_pending_phone",
        "household_members",
        ["household_id", "phone"],
        unique=True,
        postgresql_where=sa.text("phone IS NOT NULL AND invitation_status != 'declined'"),
        sqlite_where=sa.text("phone IS NOT NULL AND invitation_status != 'declined'"),
    )
    op.add_column("citizen_profiles", sa.Column("aadhaar_last4", sa.String(length=4), nullable=True))


def downgrade() -> None:
    op.drop_column("citizen_profiles", "aadhaar_last4")
    op.drop_index("uq_household_member_pending_phone", table_name="household_members")
    op.drop_index("uq_household_member_active_user", table_name="household_members")
    op.drop_index("ix_household_members_phone_aadhaar", table_name="household_members")
    op.drop_column("household_members", "invitation_status")
    op.drop_column("household_members", "social_category")
    op.drop_column("household_members", "aadhaar_last4")
