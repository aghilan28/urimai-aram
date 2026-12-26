import re
from datetime import date, datetime
from typing import Any

from app.services.doc_registry import get_doc_spec


def _parse_iso_date(raw: str) -> date | None:
    try:
        return datetime.fromisoformat(raw[:10]).date()
    except ValueError:
        return None


def _mask_aadhaar(raw: str) -> str:
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 12:
        return f"XXXX-XXXX-{digits[-4:]}"
    return "XXXX-XXXX-XXXX"


def _mask_pan(raw: str) -> str:
    clean = raw.strip().upper()
    if len(clean) == 10:
        return f"{clean[:2]}XXXX{clean[-2:]}"
    return "XXXXXXXXXX"


def extract_structured_fields(text: str, doc_type: str | None) -> dict[str, Any]:
    fields: dict[str, Any] = {}

    cert_match = re.search(r"(?:Certificate\s*(?:No|Number|#)\s*[:\-]?\s*)([A-Z0-9\-\/]{5,30})", text, re.IGNORECASE)
    if cert_match:
        fields["certificate_number"] = cert_match.group(1).strip()

    name_match = re.search(r"(?:Name|Applicant)\s*[:\-]\s*([A-Za-z .\u0B80-\u0BFF]{2,60})", text, re.IGNORECASE)
    if name_match:
        fields["name"] = name_match.group(1).strip()

    # DOB: full date vs year-only
    dob_match = re.search(r"(?:DOB|Date\s*of\s*Birth|Birth\s*Date)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2}|\d{2}/\d{2}/\d{4})", text, re.IGNORECASE)
    yob_match = re.search(r"(?:Year\s*of\s*Birth|YOB)\s*[:\-]?\s*(\d{4})", text, re.IGNORECASE)
    if dob_match:
        raw_dob = dob_match.group(1)
        if "/" in raw_dob:
            d, m, y = raw_dob.split("/")
            raw_dob = f"{y}-{m}-{d}"
        fields["dob"] = raw_dob
        fields["dob_precision"] = "full"
        parsed = _parse_iso_date(raw_dob)
        if parsed:
            today = date.today()
            fields["computed_age"] = today.year - parsed.year - ((today.month, today.day) < (parsed.month, parsed.day))
    elif yob_match:
        fields["birth_year"] = int(yob_match.group(1))
        fields["dob_precision"] = "year_only"

    # Income & period
    income_match = re.search(r"(?:(Annual|Monthly)\s*Income|Income)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([0-9,]{3,12})", text, re.IGNORECASE)
    if income_match:
        period = (income_match.group(1) or "annual").lower()
        amt = int(income_match.group(2).replace(",", ""))
        fields["income_amount"] = amt
        fields["income_period"] = period
        if period == "annual":
            fields["annual_income"] = amt

    fy_match = re.search(r"(?:Financial\s*Year|FY)\s*[:\-]?\s*(20\d{2}\s*[-–]\s*\d{2,4})", text, re.IGNORECASE)
    if fy_match:
        fields["financial_year"] = fy_match.group(1).strip()

    if "household income" in text.lower() or "family income" in text.lower():
        fields["income_scope"] = "household"
    elif "individual income" in text.lower():
        fields["income_scope"] = "individual"

    # Issue / Expiry dates
    issue_match = re.search(r"(?:Issue\s*Date|Issued\s*On)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})", text, re.IGNORECASE)
    if issue_match:
        fields["issue_date"] = issue_match.group(1)

    expiry_match = re.search(r"(?:Expiry\s*Date|Valid\s*Upto|Valid\s*Until)\s*[:\-]?\s*(\d{4}-\d{2}-\d{2})", text, re.IGNORECASE)
    if expiry_match:
        fields["expiry_date"] = expiry_match.group(1)

    qr_match = re.search(r"(?:QR|Verify\s*URL)\s*[:\-]\s*(https?://\S+)", text, re.IGNORECASE)
    if qr_match:
        fields["qr_payload"] = qr_match.group(1).strip()

    # Document-specific sensitive/domain extractions
    if doc_type == "aadhaar":
        aadhaar_match = re.search(r"\b(\d{4}\s?\d{4}\s?\d{4})\b", text)
        if aadhaar_match:
            fields["masked_aadhaar"] = _mask_aadhaar(aadhaar_match.group(1))

    if doc_type == "pan_card":
        pan_match = re.search(r"\b([A-Z]{5}[0-9]{4}[A-Z])\b", text)
        if pan_match:
            fields["masked_pan"] = _mask_pan(pan_match.group(1))
            fields["pan_format_valid"] = True

    if doc_type == "community_certificate":
        cat_match = re.search(r"(?:Community|Category|Caste)\s*[:\-]\s*([A-Za-z0-9 ()/\u0B80-\u0BFF]{2,40})", text, re.IGNORECASE)
        if cat_match:
            fields["community_category"] = cat_match.group(1).strip()

    if doc_type == "disability_certificate":
        pct_match = re.search(r"(\d{1,3})\s*%", text)
        if pct_match:
            fields["disability_percentage"] = int(pct_match.group(1))

    if doc_type == "land_patta":
        ext_match = re.search(r"(?:Extent|Area)\s*[:\-]?\s*([0-9]+(?:\.[0-9]+)?)\s*(acres?|hectares?|cents?)", text, re.IGNORECASE)
        if ext_match:
            fields["land_extent"] = float(ext_match.group(1))
            fields["land_unit"] = ext_match.group(2).lower()

    if doc_type == "ration_card":
        holder_match = re.search(r"(?:Card\s*Holder|Head\s*of\s*Family)\s*[:\-]\s*([A-Za-z .\u0B80-\u0BFF]{2,60})", text, re.IGNORECASE)
        if holder_match:
            fields["card_holder"] = holder_match.group(1).strip()
        members_match = re.search(r"(?:Members|Family\s*Members)\s*[:\-]\s*([^\n]+)", text, re.IGNORECASE)
        if members_match:
            fields["member_names"] = [m.strip() for m in members_match.group(1).split(",") if m.strip()]

    if doc_type == "nativity_certificate":
        jur_match = re.search(r"(?:District|Taluk|State)\s*[:\-]\s*([A-Za-z .\u0B80-\u0BFF]{2,40})", text, re.IGNORECASE)
        if jur_match:
            fields["nativity_jurisdiction"] = jur_match.group(1).strip()
        fields["establishes_nativity"] = True

    if doc_type == "aadhaar":
        fields["establishes_nativity"] = False
        addr_match = re.search(r"(?:Address|Addr)\s*[:\-]\s*([^\n]{5,120})", text, re.IGNORECASE)
        if addr_match:
            fields["printed_address"] = addr_match.group(1).strip()

    return fields


def validate_document_by_type(
    doc_type: str | None,
    fields: dict[str, Any],
    profile_data: dict[str, Any] | None,
    is_duplicate: bool,
    classification: dict[str, Any],
) -> tuple[str, float, dict[str, Any]]:
    spec = get_doc_spec(doc_type) if doc_type else None
    has_expiry = spec.has_expiry if spec else False

    is_expired = False
    if has_expiry and isinstance(fields.get("expiry_date"), str):
        exp_date = _parse_iso_date(fields["expiry_date"])
        if exp_date and exp_date < date.today():
            is_expired = True

    discrepancies: list[str] = []
    warnings: list[str] = []

    if doc_type == "pan_card" and not fields.get("pan_format_valid"):
        warnings.append("PAN identifier not clearly readable; manual confirmation may be required.")

    if doc_type == "aadhaar" and fields.get("dob_precision") == "year_only":
        warnings.append("Only birth year was detected on Aadhaar; exact age on a cut-off date cannot be conclusively established.")

    if doc_type == "income_certificate" and fields.get("income_period") == "monthly":
        warnings.append("Monthly income detected; not automatically multiplied by 12 unless scheme rules specify.")

    if doc_type == "ration_card":
        prof_name = str((profile_data or {}).get("full_name") or "").strip().lower()
        members = [str(m).strip().lower() for m in (fields.get("member_names") or [])]
        holder = str(fields.get("card_holder") or "").strip().lower()
        if prof_name and (members or holder):
            if prof_name == holder or prof_name in members:
                fields["member_attribution_status"] = "MATCHED"
            else:
                fields["member_attribution_status"] = "MISMATCH"
                discrepancies.append("Citizen name not found among ration card holder/members.")
        else:
            fields["member_attribution_status"] = "AMBIGUOUS"
            warnings.append("Ration card member attribution is ambiguous; member list or profile name missing.")

    if profile_data:
        prof_name = str(profile_data.get("full_name") or "").strip().lower()
        doc_name = str(fields.get("name") or "").strip().lower()
        if prof_name and doc_name and prof_name != doc_name:
            discrepancies.append(f"Name mismatch: profile='{profile_data.get('full_name')}' vs document='{fields.get('name')}'")

        prof_income = profile_data.get("annual_income")
        doc_income = fields.get("annual_income")
        if prof_income is not None and doc_income is not None:
            try:
                if abs(float(prof_income) - float(doc_income)) > 1000:
                    discrepancies.append(f"Income mismatch: profile={prof_income} vs document={doc_income}")
            except (TypeError, ValueError):
                pass

    match_status = classification.get("match_status")
    confidence = min(0.95, 0.4 + 0.12 * len(fields)) if fields else 0.25

    if match_status == "DOCUMENT_TYPE_MISMATCH":
        status = "wrong_type"
    elif is_expired:
        status = "expired"
    elif discrepancies or match_status in {"DOCUMENT_TYPE_UNCERTAIN", "UNSUPPORTED_DOCUMENT_TYPE"}:
        status = "needs_review"
    elif match_status == "DOCUMENT_TYPE_MATCH" or len(fields) >= 1:
        status = "verified"
    else:
        status = "needs_review"

    validation = {
        "is_valid_format": True,
        "is_duplicate": is_duplicate,
        "is_expired": is_expired,
        "expiry_applicable": has_expiry,
        "doc_type_mismatch": match_status == "DOCUMENT_TYPE_MISMATCH",
        "match_status": match_status,
        "detected_doc_type": classification.get("predicted_type"),
        "alternative_candidates": classification.get("alternative_candidates", []),
        "citizen_message_en": classification.get("citizen_message_en", ""),
        "citizen_message_ta": classification.get("citizen_message_ta", ""),
        "profile_discrepancies": discrepancies,
        "warnings": warnings,
        "extracted_field_count": len(fields),
        "authenticity_note": "Format and OCR validation only; not an official UIDAI/ITD/e-Sevai issuer verification.",
    }
    return status, round(confidence, 2), validation
