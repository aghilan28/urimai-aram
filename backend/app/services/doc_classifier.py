import re
from typing import Any

from app.services.doc_registry import DOCUMENT_REGISTRY


def classify_document(text: str, expected_doc_type: str | None = None) -> dict[str, Any]:
    lower = text.lower()
    scores: dict[str, float] = {}
    signals_by_type: dict[str, list[str]] = {}

    for doc_type, spec in DOCUMENT_REGISTRY.items():
        score = 0.0
        matched_signals: list[str] = []
        for kw in spec.signals:
            if kw in lower or kw in text:
                score += 0.35
                matched_signals.append(f"keyword:{kw}")
        for pat in spec.regex_signals:
            if re.search(pat, text):
                score += 0.65
                matched_signals.append(f"pattern:{pat}")
        if score > 0:
            scores[doc_type] = min(0.98, round(score, 2))
            signals_by_type[doc_type] = matched_signals

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    if not ranked:
        return {
            "predicted_type": None,
            "alternative_candidates": [],
            "confidence": 0.0,
            "supporting_signals": [],
            "contradictory_signals": [],
            "expected_type": expected_doc_type,
            "match_status": "UNSUPPORTED_DOCUMENT_TYPE" if expected_doc_type else "DOCUMENT_TYPE_UNCERTAIN",
            "requires_human_confirmation": True,
            "citizen_message_en": "Could not reliably identify the document type. Please upload a clearer image or PDF.",
            "citizen_message_ta": "ஆவணத்தின் வகையைத் தெளிவாகக் கண்டறிய முடியவில்லை. தெளிவான படம் அல்லது PDF ஐப் பதிவேற்றவும்.",
        }

    predicted_type, top_score = ranked[0]
    alternatives = [{"doc_type": k, "confidence": v} for k, v in ranked[1:3]]
    raw_expected = expected_doc_type.lower().strip() if expected_doc_type else None
    expected_norm = raw_expected
    if raw_expected:
        for reg_type in DOCUMENT_REGISTRY:
            if reg_type in raw_expected:
                expected_norm = reg_type
                break
        else:
            if "aadhar" in raw_expected or "aadhaar" in raw_expected:
                expected_norm = "aadhaar"
            elif "ration" in raw_expected or "family_card" in raw_expected:
                expected_norm = "ration_card"
            elif "pan" in raw_expected:
                expected_norm = "pan_card"
            elif "income" in raw_expected:
                expected_norm = "income_certificate"
            elif "community" in raw_expected or "caste" in raw_expected:
                expected_norm = "community_certificate"
            elif "driving" in raw_expected:
                expected_norm = "driving_license"
            elif "patta" in raw_expected or "chitta" in raw_expected or "land" in raw_expected:
                expected_norm = "land_patta"
            elif "bank" in raw_expected or "passbook" in raw_expected:
                expected_norm = "bank_passbook"
            elif "education" in raw_expected or "marksheet" in raw_expected or "bonafide" in raw_expected:
                expected_norm = "education_certificate"
            elif "birth" in raw_expected:
                expected_norm = "birth_certificate"
            elif "nativity" in raw_expected or "residence" in raw_expected:
                expected_norm = "nativity_certificate"
            elif "disability" in raw_expected or "udid" in raw_expected:
                expected_norm = "disability_certificate"
            elif "voter" in raw_expected or "epic" in raw_expected:
                expected_norm = "voter_id"
            elif "passport" in raw_expected:
                expected_norm = "passport"

    if top_score < 0.35:
        match_status = "DOCUMENT_TYPE_UNCERTAIN"
        requires_confirm = True
        msg_en = f"Document looks like '{predicted_type}' (low confidence). Please confirm or upload a clearer copy."
        msg_ta = f"இந்த ஆவணம் '{predicted_type}' போலத் தெரிகிறது (குறைந்த உறுதி). உறுதிப்படுத்தவும் அல்லது தெளிவான நகலைப் பதிவேற்றவும்."
    elif expected_norm and expected_norm != "other" and predicted_type != expected_norm:
        match_status = "DOCUMENT_TYPE_MISMATCH"
        requires_confirm = True
        pred_label = DOCUMENT_REGISTRY[predicted_type].display_name_en
        exp_label = DOCUMENT_REGISTRY[expected_norm].display_name_en if expected_norm in DOCUMENT_REGISTRY else expected_norm
        msg_en = (
            f"You uploaded a {pred_label}, but this requirement expects a {exp_label}. "
            f"Your {pred_label} has been identified separately; please upload your {exp_label} to continue."
        )
        msg_ta = (
            f"நீங்கள் {pred_label} பதிவேற்றியுள்ளீர்கள், ஆனால் இந்தத் தேவைக்கு {exp_label} அவசியம். "
            f"தொடர உங்கள் {exp_label} ஆவணத்தைப் பதிவேற்றவும்."
        )
    else:
        match_status = "DOCUMENT_TYPE_MATCH"
        requires_confirm = False
        msg_en = f"Identified as {DOCUMENT_REGISTRY[predicted_type].display_name_en}."
        msg_ta = f"{DOCUMENT_REGISTRY[predicted_type].display_name_ta} என அடையாளம் காணப்பட்டது."

    contradictory = (
        [f"Expected {expected_norm} but strongest signals matched {predicted_type}"]
        if match_status == "DOCUMENT_TYPE_MISMATCH"
        else []
    )

    return {
        "predicted_type": predicted_type,
        "alternative_candidates": alternatives,
        "confidence": top_score,
        "supporting_signals": signals_by_type.get(predicted_type, []),
        "contradictory_signals": contradictory,
        "expected_type": expected_norm,
        "match_status": match_status,
        "requires_human_confirmation": requires_confirm,
        "citizen_message_en": msg_en,
        "citizen_message_ta": msg_ta,
    }
