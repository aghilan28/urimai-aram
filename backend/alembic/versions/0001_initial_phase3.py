"""Initial Phase 3 tables: users, consents, reset tokens, citizen profiles, households.

Revision ID: 0001_initial_phase3
Revises:
Create Date: 2026-12-19
"""

from alembic import op
import sqlalchemy as sa


revision = "0001_initial_phase3"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=20), nullable=False, server_default="citizen"),
        sa.Column("preferred_lang", sa.String(length=5), nullable=False, server_default="ta"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_phone", "users", ["phone"], unique=True)

    op.create_table(
        "consent_records",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("consent_type", sa.String(length=50), nullable=False),
        sa.Column("granted", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("policy_version", sa.String(length=20), nullable=False, server_default="1.0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_consent_records_user_id", "consent_records", ["user_id"])

    op.create_table(
        "password_reset_tokens",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(length=255), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_password_reset_tokens_user_id", "password_reset_tokens", ["user_id"])

    op.create_table(
        "citizen_profiles",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("phone_number", sa.String(length=20), nullable=True),
        sa.Column("gender", sa.String(length=20), nullable=True),
        sa.Column("age", sa.Integer(), nullable=True),
        sa.Column("dob", sa.String(length=20), nullable=True),
        sa.Column("marital_status", sa.String(length=20), nullable=True),
        sa.Column("id_doc_type", sa.String(length=20), nullable=True),
        sa.Column("is_step1_unknown", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("education_level", sa.String(length=40), nullable=True),
        sa.Column("occupation_type", sa.String(length=40), nullable=True),
        sa.Column("is_student_enrolled", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_step2_unknown", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("annual_income", sa.Integer(), nullable=True),
        sa.Column("income_certificate_available", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("bpl_status", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("land_holding_acres", sa.Float(), nullable=True),
        sa.Column("is_step3_unknown", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("housing_type", sa.String(length=20), nullable=True),
        sa.Column("roof_type", sa.String(length=20), nullable=True),
        sa.Column("electricity_connection", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("cooking_gas_lpg", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_step4_unknown", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("social_category", sa.String(length=20), nullable=True),
        sa.Column("differently_abled", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("disability_percentage", sa.Integer(), nullable=True),
        sa.Column("bank_account_linked", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_step5_unknown", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_citizen_profiles_user_id", "citizen_profiles", ["user_id"], unique=True)

    op.create_table(
        "households",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("admin_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("household_name", sa.String(length=120), nullable=False),
        sa.Column("head_name", sa.String(length=120), nullable=False),
        sa.Column("head_name_ta", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("address", sa.Text(), nullable=True),
        sa.Column("state", sa.String(length=60), nullable=False, server_default="Tamil Nadu"),
        sa.Column("district", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("taluk", sa.String(length=80), nullable=False, server_default=""),
        sa.Column("area_type", sa.String(length=20), nullable=False, server_default="rural"),
        sa.Column("housing_type", sa.String(length=20), nullable=False, server_default="rented"),
        sa.Column("annual_income", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("has_ration_card", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("ration_card_category", sa.String(length=20), nullable=True),
        sa.Column("invite_code", sa.String(length=20), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_households_admin_user_id", "households", ["admin_user_id"])
    op.create_index("ix_households_invite_code", "households", ["invite_code"], unique=True)

    op.create_table(
        "household_members",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("household_id", sa.String(length=36), sa.ForeignKey("households.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("name_ta", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("relation", sa.String(length=60), nullable=False),
        sa.Column("age", sa.Integer(), nullable=False),
        sa.Column("gender", sa.String(length=20), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=True),
        sa.Column("individual_income", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="active"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_household_members_household_id", "household_members", ["household_id"])
    op.create_index("ix_household_members_user_id", "household_members", ["user_id"])

    op.create_table(
        "household_join_requests",
        sa.Column("id", sa.String(length=36), primary_key=True),
        sa.Column("household_id", sa.String(length=36), sa.ForeignKey("households.id", ondelete="CASCADE"), nullable=False),
        sa.Column("requester_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("relation", sa.String(length=60), nullable=False, server_default="Member"),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="pending"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_household_join_requests_household_id", "household_join_requests", ["household_id"])
    op.create_index("ix_household_join_requests_requester_user_id", "household_join_requests", ["requester_user_id"])


def downgrade() -> None:
    op.drop_table("household_join_requests")
    op.drop_table("household_members")
    op.drop_table("households")
    op.drop_table("citizen_profiles")
    op.drop_table("password_reset_tokens")
    op.drop_table("consent_records")
    op.drop_table("users")
