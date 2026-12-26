"""Dynamic eligibility intelligence: citizen_scheme_answers table.

Revision ID: 0008_dynamic_eligibility_answers
Revises: 0007_household_aadhaar_linking
Create Date: 2026-12-19 17:20:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0008_dynamic_eligibility_answers"
down_revision = "0007_household_aadhaar_linking"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "citizen_scheme_answers",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("submitted_by_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("target_user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("household_id", sa.String(length=36), sa.ForeignKey("households.id", ondelete="CASCADE"), nullable=False),
        sa.Column("household_member_id", sa.String(length=36), sa.ForeignKey("household_members.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scheme_id", sa.String(length=120), sa.ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("criterion_key", sa.String(length=120), nullable=False),
        sa.Column("answer_value", sa.String(length=200), nullable=False),
        sa.Column("source", sa.String(length=40), nullable=False, server_default="citizen_answer"),
        sa.Column("validation_status", sa.String(length=32), nullable=False, server_default="user_declared"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("household_member_id", "scheme_id", "criterion_key", name="uq_member_scheme_criterion"),
    )
    op.create_index("ix_citizen_scheme_answers_member", "citizen_scheme_answers", ["household_member_id"])
    op.create_index("ix_citizen_scheme_answers_scheme", "citizen_scheme_answers", ["scheme_id"])


def downgrade() -> None:
    op.drop_index("ix_citizen_scheme_answers_scheme", table_name="citizen_scheme_answers")
    op.drop_index("ix_citizen_scheme_answers_member", table_name="citizen_scheme_answers")
    op.drop_table("citizen_scheme_answers")
