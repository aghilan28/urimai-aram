from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import CitizenDocument, CitizenFact
from app.models.scheme import Scheme


def emit_facts_from_document(
    db: Session,
    user_id: str,
    doc: CitizenDocument,
    fields: dict[str, Any],
    confidence: float,
) -> None:
    if doc.processing_status in {"wrong_type", "rejected"}:
        return

    mapping: list[tuple[str, str, str]] = [
        ("name", "name", "exact"),
        ("dob", "dob", str(fields.get("dob_precision") or "full")),
        ("birth_year", "birth_year", "year_only"),
        ("computed_age", "age", "exact"),
        ("annual_income", "annual_income", "exact"),
        ("community_category", "community_category", "exact"),
        ("disability_percentage", "disability_percentage", "exact"),
        ("land_extent", "land_extent", "exact"),
    ]
    for field_key, fact_key, precision in mapping:
        if field_key in fields and fields[field_key] is not None:
            db.add(
                CitizenFact(
                    user_id=user_id,
                    source_doc_id=doc.id,
                    fact_key=fact_key,
                    value_json={"value": fields[field_key], "doc_type": doc.doc_type},
                    precision=precision,
                    confidence=confidence,
                    verification_status="format_validated" if doc.processing_status == "verified" else "ocr_extracted",
                )
            )


def load_document_facts_and_conflicts(
    db: Session,
    user_id: str,
) -> tuple[dict[str, Any], dict[str, list[Any]], dict[str, str]]:
    rows = db.scalars(
        select(CitizenFact)
        .where(CitizenFact.user_id == user_id)
        .order_by(CitizenFact.created_at.asc())
    ).all()

    values_by_key: dict[str, list[Any]] = {}
    precision_by_key: dict[str, str] = {}
    for row in rows:
        val = row.value_json.get("value") if isinstance(row.value_json, dict) else None
        if val is None:
            continue
        values_by_key.setdefault(row.fact_key, []).append(val)
        precision_by_key[row.fact_key] = row.precision

    resolved: dict[str, Any] = {}
    conflicts: dict[str, list[Any]] = {}
    for k, vals in values_by_key.items():
        distinct = list(dict.fromkeys(str(v).strip() for v in vals))
        if len(distinct) > 1:
            conflicts[k] = vals
        else:
            resolved[k] = vals[-1]
            if k == "annual_income":
                resolved["income"] = vals[-1]
    return resolved, conflicts, precision_by_key


def resolve_scheme_evidence(
    db: Session,
    user_id: str,
    scheme: Scheme,
) -> dict[str, Any]:
    docs = db.scalars(select(CitizenDocument).where(CitizenDocument.user_id == user_id)).all()
    docs_by_type: dict[str, list[CitizenDocument]] = {}
    for d in docs:
        key = (d.validation_results_json.get("detected_doc_type") or d.doc_type or "other").lower()
        docs_by_type.setdefault(key, []).append(d)

    # Also index by uploaded slot doc_type for wrong_type detection
    slot_docs: dict[str, list[CitizenDocument]] = {}
    for d in docs:
        slot_docs.setdefault(d.doc_type.lower(), []).append(d)

    raw_docs = scheme.documents_json or []
    if not raw_docs:
        return {
            "scheme_id": scheme.id,
            "evidence_config_status": "UNCONFIGURED",
            "document_readiness_status": "MISSING_DOCUMENTS",
            "ready": False,
            "mandatory_evidence_satisfied": False,
            "mandatory_unmet": ["Scheme evidence requirements are not configured"],
            "required_documents": [],
            "verified_documents": [],
            "missing_documents": ["Scheme evidence requirements are not configured"],
            "expired_documents": [],
            "wrong_type_documents": [],
            "inconsistent_documents": [],
        }

    requirements: list[dict[str, Any]] = []
    has_incomplete_config = False
    for item in raw_docs:
        if isinstance(item, str):
            has_incomplete_config = True
            requirements.append({"accepted": [item.lower()], "mandatory": True, "label": item})
        elif isinstance(item, dict):
            if "accepted_types" not in item:
                has_incomplete_config = True
            accepted = item.get("accepted_types") or [
                item.get("doc_type") or item.get("id") or item.get("name_en") or item.get("name") or "other"
            ]
            requirements.append({
                "accepted": [str(a).lower() for a in accepted if a],
                "mandatory": bool(item.get("mandatory", True)),
                "label": str(item.get("name_en") or item.get("doc_type") or accepted[0]),
            })
    evidence_config_status = "INCOMPLETE" if has_incomplete_config else "COMPLETE"

    verified: list[str] = []
    missing: list[str] = []
    expired: list[str] = []
    wrong_type: list[str] = []
    inconsistent: list[str] = []
    mandatory_unmet: list[str] = []

    for req in requirements:
        accepted = req["accepted"]
        label = req["label"]
        mandatory = req["mandatory"]

        matched_docs: list[CitizenDocument] = []
        for acc in accepted:
            matched_docs.extend(docs_by_type.get(acc, []))

        if not matched_docs:
            # Check if user uploaded a wrong document into that slot
            slot_matches: list[CitizenDocument] = []
            for acc in accepted:
                slot_matches.extend(slot_docs.get(acc, []))
            if any(d.processing_status == "wrong_type" for d in slot_matches):
                wrong_type.append(label)
            else:
                missing.append(label)
            if mandatory:
                mandatory_unmet.append(label)
            continue

        if any(d.processing_status == "verified" for d in matched_docs):
            verified.append(label)
        elif any(d.processing_status == "expired" for d in matched_docs):
            expired.append(label)
            if mandatory:
                mandatory_unmet.append(label)
        else:
            inconsistent.append(label)
            if mandatory:
                mandatory_unmet.append(label)

    if wrong_type:
        readiness_status = "WRONG_DOCUMENTS"
    elif expired:
        readiness_status = "EXPIRED_DOCUMENTS"
    elif inconsistent:
        readiness_status = "INCONSISTENT_DOCUMENTS"
    elif missing:
        readiness_status = "MISSING_DOCUMENTS"
    else:
        readiness_status = "READY"

    return {
        "scheme_id": scheme.id,
        "evidence_config_status": evidence_config_status,
        "document_readiness_status": readiness_status,
        "ready": len(mandatory_unmet) == 0,
        "mandatory_evidence_satisfied": len(mandatory_unmet) == 0,
        "mandatory_unmet": mandatory_unmet,
        "required_documents": [r["label"] for r in requirements],
        "verified_documents": verified,
        "missing_documents": missing,
        "expired_documents": expired,
        "wrong_type_documents": wrong_type,
        "inconsistent_documents": inconsistent,
    }
