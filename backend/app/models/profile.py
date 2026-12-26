from datetime import datetime, timezone
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class CitizenProfile(Base):
    __tablename__ = "citizen_profiles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, index=True, nullable=False
    )

    # Step 1: Personal Details
    full_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    phone_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    gender: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    age: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    dob: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    marital_status: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    id_doc_type: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    aadhaar_last4: Mapped[Optional[str]] = mapped_column(String(4), nullable=True)
    is_step1_unknown: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Step 2: Education & Work
    education_level: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    occupation_type: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    is_student_enrolled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_step2_unknown: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Step 3: Income & Livelihood
    annual_income: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    income_certificate_available: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    bpl_status: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    land_holding_acres: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_step3_unknown: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Step 4: Housing & Assets
    housing_type: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    roof_type: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    electricity_connection: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    cooking_gas_lpg: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_step4_unknown: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Step 5: Other Details
    social_category: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    differently_abled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    disability_percentage: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    bank_account_linked: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_step5_unknown: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    user: Mapped["User"] = relationship(back_populates="profile")

    def compute_completion_percentage(self) -> int:
        """Compute completion across the 5 profile steps without treating unknown as complete."""
        checks = [
            bool(self.full_name.strip()) and self.age is not None and bool(self.gender),
            bool(self.education_level) and bool(self.occupation_type),
            self.annual_income is not None,
            bool(self.housing_type) and bool(self.roof_type),
            bool(self.social_category),
        ]
        completed = sum(1 for ok in checks if ok)
        return int((completed / 5) * 100)
