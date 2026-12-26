from typing import Optional
from pydantic import BaseModel, Field


class CitizenProfilePayload(BaseModel):
    full_name: str = Field(default="", max_length=120)
    phone_number: Optional[str] = Field(default=None, max_length=20)
    gender: Optional[str] = Field(default=None, max_length=20)
    age: Optional[int] = Field(default=None, ge=0, le=125)
    dob: Optional[str] = Field(default=None, max_length=20)
    marital_status: Optional[str] = Field(default=None, max_length=20)
    id_doc_type: Optional[str] = Field(default=None, max_length=20)
    aadhaar_last4: Optional[str] = Field(default=None, pattern=r"^\d{4}$")
    is_step1_unknown: bool = False

    education_level: Optional[str] = Field(default=None, max_length=40)
    occupation_type: Optional[str] = Field(default=None, max_length=40)
    is_student_enrolled: bool = False
    is_step2_unknown: bool = False

    annual_income: Optional[int] = Field(default=None, ge=0)
    income_certificate_available: bool = False
    bpl_status: bool = False
    land_holding_acres: Optional[float] = Field(default=None, ge=0)
    is_step3_unknown: bool = False

    housing_type: Optional[str] = Field(default=None, max_length=20)
    roof_type: Optional[str] = Field(default=None, max_length=20)
    electricity_connection: bool = False
    cooking_gas_lpg: bool = False
    is_step4_unknown: bool = False

    social_category: Optional[str] = Field(default=None, max_length=20)
    differently_abled: bool = False
    disability_percentage: Optional[int] = Field(default=None, ge=0, le=100)
    bank_account_linked: bool = False
    is_step5_unknown: bool = False


class CitizenProfileResponse(CitizenProfilePayload):
    id: str
    user_id: str
    completion_percentage: int
