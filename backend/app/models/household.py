from datetime import datetime, timezone
import secrets
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


def _invite_code() -> str:
    return f"UA-{secrets.token_hex(3).upper()}"


class Household(Base):
    __tablename__ = "households"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    admin_user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    household_name: Mapped[str] = mapped_column(String(120), nullable=False)
    head_name: Mapped[str] = mapped_column(String(120), nullable=False)
    head_name_ta: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    state: Mapped[str] = mapped_column(String(60), default="Tamil Nadu", nullable=False)
    district: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    taluk: Mapped[str] = mapped_column(String(80), default="", nullable=False)
    area_type: Mapped[str] = mapped_column(String(20), default="rural", nullable=False)
    housing_type: Mapped[str] = mapped_column(String(20), default="rented", nullable=False)
    annual_income: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    has_ration_card: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ration_card_category: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    invite_code: Mapped[str] = mapped_column(String(20), unique=True, index=True, default=_invite_code, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow, nullable=False
    )

    members: Mapped[list["HouseholdMember"]] = relationship(
        back_populates="household", cascade="all, delete-orphan"
    )
    join_requests: Mapped[list["HouseholdJoinRequest"]] = relationship(
        back_populates="household", cascade="all, delete-orphan"
    )


class HouseholdMember(Base):
    __tablename__ = "household_members"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    household_id: Mapped[str] = mapped_column(
        ForeignKey("households.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[Optional[str]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    name_ta: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    relation: Mapped[str] = mapped_column(String(60), nullable=False)
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    gender: Mapped[str] = mapped_column(String(20), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    aadhaar_last4: Mapped[Optional[str]] = mapped_column(String(4), nullable=True)
    social_category: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    individual_income: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="active", nullable=False)
    invitation_status: Mapped[str] = mapped_column(String(20), default="none", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)

    household: Mapped["Household"] = relationship(back_populates="members")


class HouseholdJoinRequest(Base):
    __tablename__ = "household_join_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    household_id: Mapped[str] = mapped_column(
        ForeignKey("households.id", ondelete="CASCADE"), index=True, nullable=False
    )
    requester_user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    relation: Mapped[str] = mapped_column(String(60), default="Member", nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="pending", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, nullable=False)
    decided_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    household: Mapped["Household"] = relationship(back_populates="join_requests")
