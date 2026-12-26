from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class HouseholdCreateRequest(BaseModel):
    household_name: str = Field(min_length=2, max_length=120)
    head_name: str = Field(min_length=2, max_length=120)
    head_name_ta: str = Field(default="", max_length=120)
    address: Optional[str] = None
    state: str = Field(default="Tamil Nadu", max_length=60)
    district: str = Field(default="", max_length=80)
    taluk: str = Field(default="", max_length=80)
    area_type: Literal["rural", "urban"] = "rural"
    housing_type: Literal["own", "rented"] = "rented"
    annual_income: int = Field(default=0, ge=0)
    has_ration_card: bool = False
    ration_card_category: Optional[Literal["PHH", "NPHH", "AAY", "NONE"]] = None
    description: Optional[str] = None


class HouseholdMemberCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    name_ta: str = Field(default="", max_length=120)
    relation: str = Field(min_length=1, max_length=60)
    age: int = Field(ge=0, le=125)
    gender: Literal["Male", "Female", "Other"]
    phone: Optional[str] = Field(default=None, max_length=20)
    aadhaar_last4: Optional[str] = Field(default=None, pattern=r"^\d{4}$")
    social_category: Optional[str] = Field(default=None, max_length=20)
    individual_income: Optional[int] = Field(default=None, ge=0)


class HouseholdUpdateRequest(BaseModel):
    household_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    head_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    head_name_ta: Optional[str] = Field(default=None, max_length=120)
    address: Optional[str] = None
    state: Optional[str] = Field(default=None, max_length=60)
    district: Optional[str] = Field(default=None, max_length=80)
    taluk: Optional[str] = Field(default=None, max_length=80)
    area_type: Optional[Literal["rural", "urban"]] = None
    housing_type: Optional[Literal["own", "rented"]] = None
    annual_income: Optional[int] = Field(default=None, ge=0)
    has_ration_card: Optional[bool] = None
    ration_card_category: Optional[Literal["PHH", "NPHH", "AAY", "NONE"]] = None
    description: Optional[str] = None


class HouseholdMemberUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=120)
    name_ta: Optional[str] = Field(default=None, max_length=120)
    relation: Optional[str] = Field(default=None, min_length=1, max_length=60)
    age: Optional[int] = Field(default=None, ge=0, le=125)
    gender: Optional[Literal["Male", "Female", "Other"]] = None
    phone: Optional[str] = Field(default=None, max_length=20)
    social_category: Optional[str] = Field(default=None, max_length=20)
    individual_income: Optional[int] = Field(default=None, ge=0)


class HouseholdMemberResponse(BaseModel):
    id: str
    household_id: str
    user_id: Optional[str] = None
    name: str
    name_ta: str
    relation: str
    age: int
    gender: str
    phone: Optional[str] = None
    social_category: Optional[str] = None
    individual_income: Optional[int] = None
    status: str
    invitation_status: str = "none"


class HouseholdInvitationResponse(BaseModel):
    member_id: str
    household_id: str
    household_name: str
    head_name: str
    district: str
    relation: str
    member_name: str
    invitation_status: str


class InvitationRespondRequest(BaseModel):
    decision: Literal["accept", "decline"]


class MemberSchemeAnswerRequest(BaseModel):
    scheme_id: str = Field(min_length=1, max_length=120)
    criterion_key: str = Field(min_length=1, max_length=120)
    answer_value: str = Field(min_length=1, max_length=200)


class JoinHouseholdRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=20)
    relation: str = Field(default="Member", max_length=60)


class JoinRequestDecision(BaseModel):
    decision: Literal["approved", "rejected"]


class HouseholdLookupResponse(BaseModel):
    household_id: str
    household_name: str
    head_name: str
    district: str
    state: str
    member_count: int
    invite_code: str


class JoinRequestResponse(BaseModel):
    id: str
    household_id: str
    household_name: Optional[str] = None
    district: Optional[str] = None
    requester_user_id: str
    requester_name: Optional[str] = None
    requester_age: Optional[int] = None
    requester_gender: Optional[str] = None
    requester_occupation: Optional[str] = None
    relation: str
    status: str
    created_at: Optional[datetime] = None
    decided_at: Optional[datetime] = None


class HouseholdResponse(BaseModel):
    id: str
    admin_user_id: str
    is_admin: Optional[bool] = None
    household_name: str
    head_name: str
    head_name_ta: str
    address: Optional[str] = None
    state: str
    district: str
    taluk: str
    area_type: str
    housing_type: str
    annual_income: int
    has_ration_card: bool
    ration_card_category: Optional[str] = None
    invite_code: str
    description: Optional[str] = None
    members: list[HouseholdMemberResponse] = []
