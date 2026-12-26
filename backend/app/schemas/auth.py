from typing import Literal, Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=20)
    password: str = Field(min_length=8, max_length=128)
    preferred_lang: Literal["ta", "en"] = "ta"
    consent_granted: bool = True


class LoginRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)
    password: str = Field(min_length=1, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    full_name: str
    role: str
    preferred_lang: str


class UserResponse(BaseModel):
    id: str
    full_name: str
    phone: str
    role: str
    preferred_lang: str
    is_active: bool


class RecoverRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)


class RecoverConfirmRequest(BaseModel):
    phone: str = Field(min_length=8, max_length=20)
    reset_token: str = Field(min_length=6, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ConsentUpdateRequest(BaseModel):
    consent_type: str = Field(min_length=2, max_length=50)
    granted: bool
    policy_version: str = "1.0"
