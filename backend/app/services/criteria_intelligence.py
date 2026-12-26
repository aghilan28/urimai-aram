import hashlib
import re
from typing import Any

EXTRACTION_VERSION = "1.0.0"

_OPTION_LABELS = {
    "yes": "Yes",
    "no": "No",
    "unsure": "Not sure",
}


def _stable_key(prefix: str, text: str) -> str:
    digest = hashlib.sha1(text.strip().lower().encode("utf-8")).hexdigest()[:8]
    return f"{prefix}_{digest}"


def _classify_criterion_key(lower: str, idx: int) -> tuple[str, str, str, float, bool]:
    """Return (criterion_key, normalized_type, data_type, confidence, evaluable)."""
    if re.search(r"\b(government[\s-]?school|govt\.?\s+school|recognised\s+(?:educational\s+)?institution|institution\s+type|aided\s+institution|government\s+or\s+government[\s-]?aided)\b", lower):
        return "institution_type", "educational", "single_select", 0.95, True
    if re.search(
        r"\b((?:not\s+(?:already\s+)?(?:have\s+)?receiv(?:ed|ing)|already\s+receiv(?:ed|ing))\s+(?:another|the\s+same|similar|prior|any\s+other)|(?:similar|another)\s+(?:scholarship|pension|benefit|assistance)|previous\s+scholarship|already\s+availed|no\s+prior\s+benefit|same\s+academic\s+year)\b",
        lower,
    ):
        return "previous_benefit_receipt", "scheme_specific", "boolean", 0.95, True
    if re.search(r"\b(register(?:ed)?\s+with\s+(?:the\s+)?(?:welfare\s+)?board|active\s+worker\s+registration|board\s+membership)\b", lower):
        return "welfare_board_registration", "scheme_specific", "boolean", 0.92, True
    if re.search(r"\b(first[\s-]?generation\s+graduate)\b", lower):
        return "first_generation_graduate", "educational", "boolean", 0.95, True
    if re.search(r"\b(hostel(?:ler)?)\b", lower):
        return "hosteller_status", "educational", "boolean", 0.95, True
    if re.search(r"\b(minority|notified\s+minority)\b", lower):
        return "minority_community", "social", "boolean", 0.92, True
    if re.search(r"\b(income|earning|annual|lakh|rs\.?|₹)\b", lower):
        return "annual_income", "financial", "number", 0.95, True
    if re.search(r"\b(age|aged|years?\s+(?:of\s+age|old|and\s+above|below)|senior\s+citizen)\b", lower):
        return "age", "personal", "number", 0.95, True
    if re.search(r"\b(sc|st|scheduled\s+caste|scheduled\s+tribe|adi\s+dravidar|mbc|bc|dnc|obc|backward\s+class|general|oc)\b", lower):
        return "social_category", "social", "single_select", 0.95, True
    if re.search(r"\b(woman|women|female|girl|girls|daughter|widow|widowed)\b", lower):
        return "gender", "personal", "single_select", 0.95, True
    if re.search(r"\b(farmer|agriculturist|cultivator|student|enrolled|studying|unemployed)\b", lower):
        return "occupation_type", "personal", "single_select", 0.92, True
    if re.search(r"\b(disab|differently[\s-]?abled|handicapped|udid)\b", lower):
        return "differently_abled", "personal", "boolean", 0.95, True
    if re.search(r"\b(bpl|below\s+poverty\s+line)\b", lower):
        return "bpl_status", "financial", "boolean", 0.95, True
    if re.search(r"\b(acres?|hectares?|landholding|land\s+holding)\b", lower):
        return "land_holding_acres", "agricultural", "number", 0.92, True
    if re.search(r"\b(tamil\s*nadu|domicile|resident|nativity)\b", lower):
        return "tamil_nadu_resident", "personal", "boolean", 0.92, True
    if re.search(r"\b(minimum\s+marks|60%|percentage\s+of\s+marks|academic\s+performance)\b", lower):
        return "minimum_marks", "educational", "boolean", 0.85, True
    return _stable_key(f"cond_{idx + 1}", lower), "scheme_specific", "boolean", 0.60, False


def _split_compound_requirement(text: str) -> list[str]:
    """Split multi-clause natural-language eligibility sentences while preserving numeric commas."""
    parts = [p.strip() for p in re.split(r"\s*;\s*|\s+and\s+(?=(?:must|should|applicant|belong|not\s+have|residing|enrolled)\b)", text, flags=re.IGNORECASE) if p.strip()]
    return parts or [text.strip()]


def extract_normalized_criteria(
    scheme_id: str,
    raw_criteria: list[dict[str, Any]],
    exclusions: list[str] | None = None,
    jurisdiction_level: str = "TAMIL_NADU",
) -> list[dict[str, Any]]:
    """Extract and normalize natural-language criteria into structured, provenance-backed records."""
    normalized: list[dict[str, Any]] = []
    seen_keys: set[str] = set()
    idx = 0

    for item in raw_criteria:
        req_text = str(item.get("requirement_en") or "").strip()
        if not req_text:
            continue
        mandatory = bool(item.get("mandatory", True))
        for clause in _split_compound_requirement(req_text):
            lower = clause.lower()
            if re.match(r"^(?:preference|priority\s+(?:will\s+be\s+)?given|preferential|subject\s+to\s+availability)\b", lower):
                clause_mandatory = False
            else:
                clause_mandatory = mandatory

            key, norm_type, data_type, confidence, evaluable = _classify_criterion_key(lower, idx)
            if key in seen_keys:
                key = _stable_key(key, clause)
            seen_keys.add(key)

            scope = "HOUSEHOLD" if re.search(r"\b(household|family\s+income|ration\s+card)\b", lower) else "APPLICANT"
            if re.search(r"\b(father|mother|parent|senior\s+citizen|daughter|son|child|member)\b", lower) and scope == "APPLICANT":
                scope = "ANY_MEMBER"

            normalized.append({
                "criterion_id": f"{scheme_id}:{key}",
                "criterion_key": key,
                "label": clause,
                "normalized_type": norm_type,
                "data_type": data_type,
                "mandatory": clause_mandatory,
                "beneficiary_scope": scope,
                "source_text": req_text,
                "source_scheme_id": scheme_id,
                "jurisdiction_level": jurisdiction_level,
                "extraction_confidence": confidence,
                "verification_status": "extracted_unverified",
                "evaluable": evaluable,
                "extraction_version": EXTRACTION_VERSION,
            })
            idx += 1

    for ex in exclusions or []:
        ex_text = str(ex or "").strip()
        if not ex_text:
            continue
        cls_key, _, ex_data_type, _, _ = _classify_criterion_key(ex_text.lower(), idx)
        ex_key = cls_key if not cls_key.startswith("cond_") else _stable_key("excl", ex_text)
        if ex_key in seen_keys:
            ex_key = _stable_key(ex_key, ex_text)
        seen_keys.add(ex_key)
        normalized.append({
            "criterion_id": f"{scheme_id}:{ex_key}",
            "criterion_key": ex_key,
            "label": ex_text,
            "normalized_type": "exclusion",
            "data_type": ex_data_type if ex_key == "previous_benefit_receipt" else "boolean",
            "mandatory": True,
            "beneficiary_scope": "APPLICANT",
            "source_text": ex_text,
            "source_scheme_id": scheme_id,
            "jurisdiction_level": jurisdiction_level,
            "extraction_confidence": 0.85,
            "verification_status": "extracted_unverified",
            "evaluable": True,
            "extraction_version": EXTRACTION_VERSION,
        })

    return normalized


def build_dynamic_question(
    criterion_key: str,
    label: str,
    scheme_id: str,
    scheme_title: str,
    member_id: str,
    member_name: str,
    member_relation: str,
    mandatory: bool = True,
) -> dict[str, Any]:
    """Generate a focused, typed dynamic question for a missing eligibility condition."""
    if criterion_key == "institution_type":
        return {
            "question_id": f"{scheme_id}:{member_id}:{criterion_key}",
            "criterion_key": criterion_key,
            "scheme_id": scheme_id,
            "scheme_title": scheme_title,
            "member_id": member_id,
            "beneficiary_name": member_name,
            "beneficiary_relation": member_relation,
            "label": "Which type of institution does this beneficiary attend?",
            "why_needed": label,
            "input_type": "single_select",
            "mandatory": mandatory,
            "options": [
                {"value": "government", "label": "Government"},
                {"value": "government_aided", "label": "Government-aided"},
                {"value": "private", "label": "Private"},
                {"value": "other", "label": "Other"},
                {"value": "unsure", "label": "Not sure"},
            ],
        }
    if criterion_key == "previous_benefit_receipt":
        return {
            "question_id": f"{scheme_id}:{member_id}:{criterion_key}",
            "criterion_key": criterion_key,
            "scheme_id": scheme_id,
            "scheme_title": scheme_title,
            "member_id": member_id,
            "beneficiary_name": member_name,
            "beneficiary_relation": member_relation,
            "label": "Has this beneficiary previously received this scholarship or benefit?",
            "why_needed": label,
            "input_type": "single_select",
            "mandatory": mandatory,
            "options": [
                {"value": "no", "label": "No (Not previously received)"},
                {"value": "yes", "label": "Yes (Previously received)"},
                {"value": "unsure", "label": "Not sure"},
            ],
        }
    if criterion_key == "welfare_board_registration":
        return {
            "question_id": f"{scheme_id}:{member_id}:{criterion_key}",
            "criterion_key": criterion_key,
            "scheme_id": scheme_id,
            "scheme_title": scheme_title,
            "member_id": member_id,
            "beneficiary_name": member_name,
            "beneficiary_relation": member_relation,
            "label": "Is this beneficiary actively registered with the required Welfare Board?",
            "why_needed": label,
            "input_type": "single_select",
            "mandatory": mandatory,
            "options": [
                {"value": "yes", "label": "Yes"},
                {"value": "no", "label": "No"},
                {"value": "unsure", "label": "Not sure"},
            ],
        }

    return {
        "question_id": f"{scheme_id}:{member_id}:{criterion_key}",
        "criterion_key": criterion_key,
        "scheme_id": scheme_id,
        "scheme_title": scheme_title,
        "member_id": member_id,
        "beneficiary_name": member_name,
        "beneficiary_relation": member_relation,
        "label": f"Does {member_name} meet this condition: {label}",
        "why_needed": label,
        "input_type": "single_select",
        "mandatory": mandatory,
        "options": [
            {"value": "yes", "label": "Yes"},
            {"value": "no", "label": "No"},
            {"value": "unsure", "label": "Not sure"},
        ],
    }


def validate_answer_value(criterion_key: str, answer_value: str) -> tuple[bool, str]:
    val = str(answer_value or "").strip().lower()
    if not val:
        return False, "Answer value cannot be empty."
    if criterion_key == "institution_type":
        allowed = {"government", "government_aided", "private", "other", "unsure"}
        if val not in allowed:
            return False, f"Invalid institution_type; expected one of {sorted(allowed)}."
        return True, val
    if len(val) > 200:
        return False, "Answer value exceeds 200 characters."
    return True, val
