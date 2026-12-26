"""Phase 7 fact graph table: citizen_facts.

Revision ID: 0006_phase7_facts
Revises: 0005_phase7_documents
Create Date: 2026-12-19 10:15:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0006_phase7_facts"
down_revision = "0005_phase7_documents"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "citizen_facts",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("source_doc_id", sa.Uuid(), sa.ForeignKey("citizen_documents.id", ondelete="CASCADE"), nullable=True),
        sa.Column("fact_key", sa.String(length=120), nullable=False),
        sa.Column("value_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("precision", sa.String(length=32), nullable=False, server_default="exact"),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("verification_status", sa.String(length=32), nullable=False, server_default="ocr_extracted"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_citizen_facts_user_id", "citizen_facts", ["user_id"])
    op.create_index("ix_citizen_facts_fact_key", "citizen_facts", ["fact_key"])


def downgrade() -> None:
    op.drop_table("citizen_facts")
