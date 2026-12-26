from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SchemeSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title_en: str
    title_ta: str
    department_en: str
    department_ta: str
    jurisdiction: str
    category: str
    description_en: str
    description_ta: str
    benefits_summary_en: str
    benefits_summary_ta: str
    official_url: str
    verification_status: str
    is_active: bool


class SchemeDetailResponse(SchemeSummaryResponse):
    rules_json: list[dict[str, Any]] = Field(default_factory=list)
    documents_json: list[dict[str, Any]] = Field(default_factory=list)
    steps_json: list[dict[str, Any]] = Field(default_factory=list)
    metadata_json: dict[str, Any] = Field(default_factory=dict)
    created_at: datetime
    updated_at: datetime


class SchemeListResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[SchemeSummaryResponse]


class SchemeCreateRequest(BaseModel):
    id: str = Field(min_length=2, max_length=120)
    title_en: str = Field(min_length=2, max_length=300)
    title_ta: str = ""
    department_en: str = ""
    department_ta: str = ""
    jurisdiction: str = "tamil_nadu"
    category: str = "other"
    description_en: str = ""
    description_ta: str = ""
    benefits_summary_en: str = ""
    benefits_summary_ta: str = ""
    official_url: str = ""
    verification_status: str = "unverified"
    is_active: bool = True
    rules_json: list[dict[str, Any]] = Field(default_factory=list)
    documents_json: list[dict[str, Any]] = Field(default_factory=list)
    steps_json: list[dict[str, Any]] = Field(default_factory=list)
    metadata_json: dict[str, Any] = Field(default_factory=dict)


class SchemeUpdateRequest(BaseModel):
    title_en: str | None = None
    title_ta: str | None = None
    department_en: str | None = None
    department_ta: str | None = None
    jurisdiction: str | None = None
    category: str | None = None
    description_en: str | None = None
    description_ta: str | None = None
    benefits_summary_en: str | None = None
    benefits_summary_ta: str | None = None
    official_url: str | None = None
    verification_status: str | None = None
    is_active: bool | None = None
    rules_json: list[dict[str, Any]] | None = None
    documents_json: list[dict[str, Any]] | None = None
    steps_json: list[dict[str, Any]] | None = None
    metadata_json: dict[str, Any] | None = None


class SavedSchemeResponse(BaseModel):
    scheme_id: str
    saved: bool


class RuleVersionCreateRequest(BaseModel):
    rules_json: list[dict[str, Any]] = Field(default_factory=list)
    change_summary: str = ""


class RuleVersionTransitionRequest(BaseModel):
    target_status: str = Field(
        pattern="^(draft|source_review|rule_configuration|tamil_review|validation|independent_approval|published|archived)$"
    )


class RuleVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    scheme_id: str
    version_number: int
    rules_json: list[dict[str, Any]]
    status: str
    created_by: str
    approved_by: str | None = None
    change_summary: str
    created_at: datetime
    published_at: datetime | None = None


class SchemeSourceCreateRequest(BaseModel):
    title: str = Field(min_length=2, max_length=300)
    source_url: str = ""
    source_type: str = "official_portal"
    publication_date: str = ""
    effective_date: str = ""
    freshness_status: str = "fresh"


class SchemeSourceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    scheme_id: str
    title: str
    source_url: str
    source_type: str
    publication_date: str
    effective_date: str
    freshness_status: str
    last_verified_at: datetime
    created_at: datetime
