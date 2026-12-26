from pathlib import Path
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.document import CitizenDocument, CitizenNotification
from app.models.profile import CitizenProfile
from app.models.scheme import Scheme
from app.models.user import User
from app.schemas.document import (
    DocumentReadinessResponse,
    DocumentReassignRequest,
    DocumentResponse,
    DocumentReviewRequest,
    NotificationResponse,
)
from app.services.document_intelligence import (
    compute_sha256,
    process_document_pipeline,
    validate_file_bytes,
)
from app.services.fact_graph import emit_facts_from_document, resolve_scheme_evidence
from app.services.security_scanner import scan_bytes_for_malware, upload_rate_limiter

router = APIRouter(prefix="/documents", tags=["documents"])

STORAGE_ROOT = Path(__file__).resolve().parents[4] / "storage" / "documents"


def _require_reviewer(user: User = Depends(get_current_user)) -> User:
    if user.role not in {"admin", "reviewer"}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Reviewer or admin role required")
    return user


@router.post("/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    doc_type: str = Form(default="other"),
    scheme_id: str | None = Form(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    allowed, retry_after = upload_rate_limiter.check_and_record(user.id)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Upload rate limit exceeded. Retry after {retry_after}s.",
        )

    content = await file.read()
    filename = file.filename or "document.bin"
    mime_type = file.content_type or "application/octet-stream"

    ok, reason = validate_file_bytes(filename, mime_type, content)
    if not ok:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=reason)

    scan_status, scan_detail = scan_bytes_for_malware(content)
    if scan_status == "infected":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=scan_detail)
    if scan_status == "scanner_unavailable" and "required" in scan_detail.lower():
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=scan_detail)

    sha256 = compute_sha256(content)
    is_duplicate = (
        db.scalar(
            select(CitizenDocument).where(CitizenDocument.user_id == user.id, CitizenDocument.sha256_hash == sha256)
        )
        is not None
    )

    profile = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == user.id))
    profile_data = (
        {col.name: getattr(profile, col.name) for col in profile.__table__.columns}
        if profile
        else None
    )

    proc_status, confidence, fields, validation = process_document_pipeline(
        filename=filename,
        mime_type=mime_type,
        content=content,
        expected_doc_type=doc_type,
        profile_data=profile_data,
        is_duplicate=is_duplicate,
    )
    validation["malware_scan_status"] = scan_status
    validation["malware_scan_detail"] = scan_detail

    STORAGE_ROOT.mkdir(parents=True, exist_ok=True)
    safe_name = f"{uuid4()}_{Path(filename).name}"
    dest = STORAGE_ROOT / safe_name
    dest.write_bytes(content)

    doc = CitizenDocument(
        user_id=user.id,
        scheme_id=scheme_id,
        doc_type=doc_type,
        filename=filename,
        mime_type=mime_type,
        file_size=len(content),
        sha256_hash=sha256,
        storage_path=str(dest),
        processing_status=proc_status,
        confidence_score=confidence,
        extracted_fields_json=fields,
        validation_results_json=validation,
    )
    db.add(doc)
    db.flush()
    emit_facts_from_document(db, user.id, doc, fields, confidence)
    db.add(
        CitizenNotification(
            user_id=user.id,
            title=f"Document processed: {filename}",
            message=f"Status: {proc_status} (confidence {int(confidence * 100)}%). {validation.get('citizen_message_en', '')}",
            category="document",
        )
    )
    db.commit()
    db.refresh(doc)
    return DocumentResponse.model_validate(doc)


@router.post("/{doc_id}/reassign", response_model=DocumentResponse)
def reassign_document_type(
    doc_id: UUID,
    payload: DocumentReassignRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    doc = db.get(CitizenDocument, doc_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    doc.doc_type = payload.target_doc_type.lower().strip()
    if doc.processing_status == "wrong_type":
        doc.processing_status = "verified" if doc.extracted_fields_json else "needs_review"
    emit_facts_from_document(db, user.id, doc, doc.extracted_fields_json or {}, doc.confidence_score)
    db.commit()
    db.refresh(doc)
    return DocumentResponse.model_validate(doc)


@router.get("", response_model=list[DocumentResponse])
def list_my_documents(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[DocumentResponse]:
    rows = db.scalars(
        select(CitizenDocument).where(CitizenDocument.user_id == user.id).order_by(CitizenDocument.created_at.desc())
    ).all()
    return [DocumentResponse.model_validate(r) for r in rows]


@router.get("/{doc_id}", response_model=DocumentResponse)
def get_document(
    doc_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    doc = db.get(CitizenDocument, doc_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    return DocumentResponse.model_validate(doc)


@router.delete("/{doc_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    doc_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    doc = db.get(CitizenDocument, doc_id)
    if not doc or doc.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    path = Path(doc.storage_path)
    if path.exists():
        path.unlink(missing_ok=True)
    db.delete(doc)
    db.commit()


@router.get("/readiness/{scheme_id}", response_model=DocumentReadinessResponse)
def get_document_readiness(
    scheme_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentReadinessResponse:
    scheme = db.get(Scheme, scheme_id)
    if not scheme:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")

    summary = resolve_scheme_evidence(db, user.id, scheme)
    summary["application_readiness"] = {
        "application_ready": bool(summary["ready"] and scheme.official_url),
        "official_url": scheme.official_url,
        "application_steps_count": len(scheme.steps_json or []),
    }
    return DocumentReadinessResponse(**summary)


@router.post("/admin/{doc_id}/review", response_model=DocumentResponse)
def review_document(
    doc_id: UUID,
    payload: DocumentReviewRequest,
    _: User = Depends(_require_reviewer),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    doc = db.get(CitizenDocument, doc_id)
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")
    doc.processing_status = payload.status
    doc.reviewer_notes = payload.reviewer_notes
    db.add(
        CitizenNotification(
            user_id=doc.user_id,
            title=f"Document review update: {doc.filename}",
            message=f"Reviewer set status to '{payload.status}'. {payload.reviewer_notes}",
            category="document",
        )
    )
    db.commit()
    db.refresh(doc)
    return DocumentResponse.model_validate(doc)


@router.get("/notifications", response_model=list[NotificationResponse])
def list_notifications(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[NotificationResponse]:
    rows = db.scalars(
        select(CitizenNotification)
        .where(CitizenNotification.user_id == user.id)
        .order_by(CitizenNotification.created_at.desc())
    ).all()
    return [NotificationResponse.model_validate(r) for r in rows]


@router.post("/notifications/{notif_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notif_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationResponse:
    notif = db.get(CitizenNotification, notif_id)
    if not notif or notif.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    notif.is_read = True
    db.commit()
    db.refresh(notif)
    return NotificationResponse.model_validate(notif)
