from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    user_id: str
    scheme_id: str | None
    doc_type: str
    filename: str
    mime_type: str
    file_size: int
    sha256_hash: str
    processing_status: str
    confidence_score: float
    extracted_fields_json: dict[str, Any]
    validation_results_json: dict[str, Any]
    reviewer_notes: str
    created_at: datetime
    updated_at: datetime


class DocumentReviewRequest(BaseModel):
    status: str
    reviewer_notes: str = ""


class DocumentReadinessResponse(BaseModel):
    scheme_id: str
    evidence_config_status: str = "COMPLETE"
    document_readiness_status: str
    ready: bool
    mandatory_evidence_satisfied: bool
    required_documents: list[str]
    verified_documents: list[str]
    missing_documents: list[str]
    expired_documents: list[str]
    wrong_type_documents: list[str]
    inconsistent_documents: list[str]
    application_readiness: dict[str, Any] = {}


class DocumentReassignRequest(BaseModel):
    target_doc_type: str


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    message: str
    category: str
    is_read: bool
    created_at: datetime
