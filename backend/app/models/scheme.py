import uuid
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Scheme(Base):
    __tablename__ = "schemes"

    id: Mapped[str] = mapped_column(String(120), primary_key=True)
    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_ta: Mapped[str] = mapped_column(String(300), nullable=False, default="")
    department_en: Mapped[str] = mapped_column(String(250), nullable=False, default="")
    department_ta: Mapped[str] = mapped_column(String(250), nullable=False, default="")
    jurisdiction: Mapped[str] = mapped_column(String(40), nullable=False, default="tamil_nadu", index=True)
    category: Mapped[str] = mapped_column(String(80), nullable=False, default="other", index=True)
    description_en: Mapped[str] = mapped_column(Text, nullable=False, default="")
    description_ta: Mapped[str] = mapped_column(Text, nullable=False, default="")
    benefits_summary_en: Mapped[str] = mapped_column(Text, nullable=False, default="")
    benefits_summary_ta: Mapped[str] = mapped_column(Text, nullable=False, default="")
    official_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    verification_status: Mapped[str] = mapped_column(String(32), nullable=False, default="unverified", index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    rules_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    documents_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    steps_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    metadata_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)


class SavedScheme(Base):
    __tablename__ = "saved_schemes"
    __table_args__ = (UniqueConstraint("user_id", "scheme_id", name="uq_saved_user_scheme"),)

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[str] = mapped_column(ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)


class SchemeRuleVersion(Base):
    __tablename__ = "scheme_rule_versions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[str] = mapped_column(ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    rules_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", index=True)
    created_by: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    approved_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    change_summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SchemeSource(Base):
    __tablename__ = "scheme_sources"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    scheme_id: Mapped[str] = mapped_column(ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(300), nullable=False)
    source_url: Mapped[str] = mapped_column(String(500), nullable=False, default="")
    source_type: Mapped[str] = mapped_column(String(64), nullable=False, default="official_portal")
    publication_date: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    effective_date: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    freshness_status: Mapped[str] = mapped_column(String(32), nullable=False, default="fresh")
    last_verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
