import uuid
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class SchemeAssessment(Base):
    __tablename__ = "scheme_assessments"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[str] = mapped_column(String(120), ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    rule_version_number: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    overall_outcome: Mapped[str] = mapped_column(String(48), nullable=False, index=True)
    answers_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    fact_snapshot_json: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    criterion_results_json: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)


class CitizenSchemeAnswer(Base):
    __tablename__ = "citizen_scheme_answers"
    __table_args__ = (
        UniqueConstraint("household_member_id", "scheme_id", "criterion_key", name="uq_member_scheme_criterion"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    submitted_by_user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    target_user_id: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    household_id: Mapped[str] = mapped_column(String(36), ForeignKey("households.id", ondelete="CASCADE"), nullable=False, index=True)
    household_member_id: Mapped[str] = mapped_column(String(36), ForeignKey("household_members.id", ondelete="CASCADE"), nullable=False, index=True)
    scheme_id: Mapped[str] = mapped_column(String(120), ForeignKey("schemes.id", ondelete="CASCADE"), nullable=False, index=True)
    criterion_key: Mapped[str] = mapped_column(String(120), nullable=False)
    answer_value: Mapped[str] = mapped_column(String(200), nullable=False)
    source: Mapped[str] = mapped_column(String(40), nullable=False, default="citizen_answer")
    validation_status: Mapped[str] = mapped_column(String(32), nullable=False, default="user_declared")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=_utcnow, onupdate=_utcnow)
