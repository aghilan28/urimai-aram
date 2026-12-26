"""Phase 7 tables: citizen_documents and citizen_notifications.

Revision ID: 0005_phase7_documents
Revises: 0004_phase5_assessments
Create Date: 2026-12-19 09:35:00.000000
"""

from alembic import op
import sqlalchemy as sa

revision = "0005_phase7_documents"
down_revision = "0004_phase5_assessments"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "citizen_documents",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scheme_id", sa.String(length=120), nullable=True),
        sa.Column("doc_type", sa.String(length=64), nullable=False, server_default="other"),
        sa.Column("filename", sa.String(length=255), nullable=False),
        sa.Column("mime_type", sa.String(length=100), nullable=False),
        sa.Column("file_size", sa.Integer(), nullable=False),
        sa.Column("sha256_hash", sa.String(length=64), nullable=False),
        sa.Column("storage_path", sa.String(length=500), nullable=False),
        sa.Column("processing_status", sa.String(length=32), nullable=False, server_default="uploaded"),
        sa.Column("confidence_score", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("extracted_fields_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("validation_results_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("reviewer_notes", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_citizen_documents_user_id", "citizen_documents", ["user_id"])
    op.create_index("ix_citizen_documents_sha256_hash", "citizen_documents", ["sha256_hash"])
    op.create_index("ix_citizen_documents_processing_status", "citizen_documents", ["processing_status"])

    op.create_table(
        "citizen_notifications",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.String(length=36), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("category", sa.String(length=32), nullable=False, server_default="document"),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_citizen_notifications_user_id", "citizen_notifications", ["user_id"])


def downgrade() -> None:
    op.drop_table("citizen_notifications")
    op.drop_table("citizen_documents")
