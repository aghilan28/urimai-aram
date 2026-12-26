from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class AssessSchemeRequest(BaseModel):
    answers: dict[str, Any] = Field(default_factory=dict)
    household_id: UUID | None = None


class MultiAssessRequest(BaseModel):
    scheme_ids: list[str] = Field(min_length=1, max_length=50)
    answers_by_scheme: dict[str, dict[str, Any]] = Field(default_factory=dict)
    household_id: UUID | None = None


class CriterionResultResponse(BaseModel):
    field: str
    label: str
    mandatory: bool
    official_requirement: str
    supplied_information: Any = None
    source: str
    evaluation_status: str
    explanation: str
    evidence_requirements: list[Any] = Field(default_factory=list)
    next_action: str


class AssessmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: str
    scheme_id: str
    rule_version_number: int
    overall_outcome: str
    answers_json: dict[str, Any]
    fact_snapshot_json: dict[str, Any]
    criterion_results_json: list[dict[str, Any]]
    created_at: datetime
    updated_at: datetime


class ReassessmentResponse(BaseModel):
    previous_outcome: str
    current_outcome: str
    changed: bool
    assessment: AssessmentResponse
