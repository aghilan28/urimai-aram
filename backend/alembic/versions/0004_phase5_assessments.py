"""Phase 5 tables: scheme_assessments.

Revision ID: 0004_phase5_assessments
Revises: 0003_phase4_governance
Create Date: 2026-12-19 01:35:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0004_phase5_assessments"
down_revision = "0003_phase4_governance"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "scheme_assessments",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scheme_id", sa.String(length=120), sa.ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("rule_version_number", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("overall_outcome", sa.String(length=48), nullable=False),
        sa.Column("answers_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("fact_snapshot_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("criterion_results_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_scheme_assessments_user_id", "scheme_assessments", ["user_id"])
    op.create_index("ix_scheme_assessments_scheme_id", "scheme_assessments", ["scheme_id"])
    op.create_index("ix_scheme_assessments_overall_outcome", "scheme_assessments", ["overall_outcome"])


def downgrade() -> None:
    op.drop_table("scheme_assessments")
