"""Phase 4 tables: schemes and saved_schemes.

Revision ID: 0002_phase4_schemes
Revises: 0001_initial_phase3
Create Date: 2026-12-19 01:20:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0002_phase4_schemes"
down_revision = "0001_initial_phase3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "schemes",
        sa.Column("id", sa.String(length=120), primary_key=True),
        sa.Column("title_en", sa.String(length=300), nullable=False),
        sa.Column("title_ta", sa.String(length=300), nullable=False, server_default=""),
        sa.Column("department_en", sa.String(length=250), nullable=False, server_default=""),
        sa.Column("department_ta", sa.String(length=250), nullable=False, server_default=""),
        sa.Column("jurisdiction", sa.String(length=40), nullable=False, server_default="tamil_nadu"),
        sa.Column("category", sa.String(length=80), nullable=False, server_default="other"),
        sa.Column("description_en", sa.Text(), nullable=False, server_default=""),
        sa.Column("description_ta", sa.Text(), nullable=False, server_default=""),
        sa.Column("benefits_summary_en", sa.Text(), nullable=False, server_default=""),
        sa.Column("benefits_summary_ta", sa.Text(), nullable=False, server_default=""),
        sa.Column("official_url", sa.String(length=500), nullable=False, server_default=""),
        sa.Column("verification_status", sa.String(length=32), nullable=False, server_default="unverified"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("rules_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("documents_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("steps_json", sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("metadata_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_schemes_jurisdiction", "schemes", ["jurisdiction"])
    op.create_index("ix_schemes_category", "schemes", ["category"])
    op.create_index("ix_schemes_verification_status", "schemes", ["verification_status"])

    op.create_table(
        "saved_schemes",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scheme_id", sa.String(length=120), sa.ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "scheme_id", name="uq_saved_user_scheme"),
    )
    op.create_index("ix_saved_schemes_user_id", "saved_schemes", ["user_id"])
    op.create_index("ix_saved_schemes_scheme_id", "saved_schemes", ["scheme_id"])


def downgrade() -> None:
    op.drop_table("saved_schemes")
    op.drop_table("schemes")
