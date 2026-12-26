"""Phase 4 governance tables: scheme_rule_versions and scheme_sources.

Revision ID: 0003_phase4_governance
Revises: 0002_phase4_schemes
Create Date: 2026-12-19 01:30:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0003_phase4_governance"
down_revision = "0002_phase4_schemes"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "scheme_rule_versions",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("scheme_id", sa.String(length=120), sa.ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("version_number", sa.Integer(), nullable=False),
        sa.Column("rules_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="draft"),
        sa.Column("created_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("approved_by", sa.String(length=36), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("change_summary", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_scheme_rule_versions_scheme_id", "scheme_rule_versions", ["scheme_id"])
    op.create_index("ix_scheme_rule_versions_status", "scheme_rule_versions", ["status"])

    op.create_table(
        "scheme_sources",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("scheme_id", sa.String(length=120), sa.ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=300), nullable=False),
        sa.Column("source_url", sa.String(length=500), nullable=False, server_default=""),
        sa.Column("source_type", sa.String(length=64), nullable=False, server_default="official_portal"),
        sa.Column("publication_date", sa.String(length=32), nullable=False, server_default=""),
        sa.Column("effective_date", sa.String(length=32), nullable=False, server_default=""),
        sa.Column("freshness_status", sa.String(length=32), nullable=False, server_default="fresh"),
        sa.Column("last_verified_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_scheme_sources_scheme_id", "scheme_sources", ["scheme_id"])


def downgrade() -> None:
    op.drop_table("scheme_sources")
    op.drop_table("scheme_rule_versions")
