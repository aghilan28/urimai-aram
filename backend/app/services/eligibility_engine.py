from datetime import date, datetime
import re
from typing import Any

CRITERION_MATCHED = "MATCHED"
CRITERION_NOT_MATCHED = "NOT_MATCHED"
CRITERION_UNVERIFIED = "UNVERIFIED"
CRITERION_CONFLICTING = "CONFLICTING"

OUTCOME_POTENTIALLY_ELIGIBLE = "POTENTIALLY_ELIGIBLE"
OUTCOME_NOT_ELIGIBLE = "NOT_ELIGIBLE_KNOWN_RULES"
OUTCOME_CONDITIONAL = "CONDITIONAL"
OUTCOME_INSUFFICIENT = "INSUFFICIENT_INFORMATION"
OUTCOME_CONFLICTING = "CONFLICTING_INFORMATION"
OUTCOME_REQUIRES_VERIFICATION = "REQUIRES_OFFICIAL_VERIFICATION"
OUTCOME_UNCONFIGURED = "UNCONFIGURED"


def _compute_age_from_dob(dob_val: Any, reference_date: date | None = None) -> int | None:
    if not isinstance(dob_val, str) or not dob_val.strip():
        return None
    try:
        dob = datetime.fromisoformat(dob_val.strip()[:10]).date()
        ref = reference_date or date.today()
        return ref.year - dob.year - ((ref.month, ref.day) < (dob.month, dob.day))
    except ValueError:
        return None


def build_fact_snapshot(
    profile_data: dict[str, Any] | None,
    household_data: dict[str, Any] | None,
    answers: dict[str, Any] | None,
    reference_date: date | None = None,
) -> dict[str, Any]:
    facts: dict[str, Any] = {}
    if profile_data:
        for k, v in profile_data.items():
            if v is not None and v != "":
                facts[k] = v
        if "age" not in facts and "dob" in facts:
            computed = _compute_age_from_dob(facts["dob"], reference_date=reference_date)
            if computed is not None:
                facts["age"] = computed
    if household_data:
        for k, v in household_data.items():
            if v is not None and v != "":
                facts[k] = v
    if answers:
        for k, v in answers.items():
            if v is not None and v != "":
                facts[k] = v
    return facts


def _check_operator(op: str, actual: Any, expected: Any) -> tuple[bool, str]:
    op_u = op.upper()
    if op_u in {"EQ", "="}:
        ok = str(actual).strip().lower() == str(expected).strip().lower()
        return ok, "Condition satisfied." if ok else f"Expected '{expected}', got '{actual}'."
    if op_u in {"NEQ", "!="}:
        ok = str(actual).strip().lower() != str(expected).strip().lower()
        return ok, "Condition satisfied." if ok else f"Value '{actual}' is excluded."
    if op_u == "CONTAINS":
        ok = str(expected).strip().lower() in str(actual).strip().lower()
        return ok, "Condition satisfied." if ok else f"Value '{actual}' does not contain '{expected}'."
    if op_u == "BOOLEAN_TRUE":
        ok = str(actual).strip().lower() in {"true", "1", "yes"}
        return ok, "Condition satisfied." if ok else f"Expected true, got '{actual}'."
    if op_u == "BOOLEAN_FALSE":
        ok = str(actual).strip().lower() in {"false", "0", "no"}
        return ok, "Condition satisfied." if ok else f"Expected false, got '{actual}'."
    if op_u == "IN" and isinstance(expected, list):
        allowed = {str(x).strip().lower() for x in expected}
        ok = str(actual).strip().lower() in allowed
        return ok, "Condition satisfied." if ok else f"Value '{actual}' is not in {expected}."
    if op_u == "NOT_IN" and isinstance(expected, list):
        disallowed = {str(x).strip().lower() for x in expected}
        ok = str(actual).strip().lower() not in disallowed
        return ok, "Condition satisfied." if ok else f"Value '{actual}' is in excluded list {expected}."
    try:
        a_num = float(actual)
        if op_u == "GT":
            ok = a_num > float(expected)
            return ok, "Condition satisfied." if ok else f"{actual} is not > {expected}."
        if op_u == "GTE":
            ok = a_num >= float(expected)
            return ok, "Condition satisfied." if ok else f"{actual} is below minimum {expected}."
        if op_u == "LT":
            ok = a_num < float(expected)
            return ok, "Condition satisfied." if ok else f"{actual} is not < {expected}."
        if op_u == "LTE":
            ok = a_num <= float(expected)
            return ok, "Condition satisfied." if ok else f"{actual} exceeds maximum {expected}."
        if op_u == "BETWEEN" and isinstance(expected, (list, tuple)) and len(expected) == 2:
            ok = float(expected[0]) <= a_num <= float(expected[1])
            return ok, "Condition satisfied." if ok else f"{actual} is outside [{expected[0]}, {expected[1]}]."
    except (TypeError, ValueError):
        return False, f"Value '{actual}' is invalid for numeric operator {op_u}."
    return False, f"Unsupported operator {op_u}."


def _evaluate_leaf(
    rule: dict[str, Any],
    profile_facts: dict[str, Any],
    answers: dict[str, Any],
    doc_conflicts: dict[str, list[Any]] | None = None,
    fact_precisions: dict[str, str] | None = None,
    household_members: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    field = str(rule.get("field") or rule.get("attribute") or rule.get("id") or "unknown")
    label = str(rule.get("label") or rule.get("title") or field)
    mandatory = bool(rule.get("mandatory", True))
    scope = str(rule.get("scope") or "APPLICANT").upper()
    evidence = rule.get("evidence_requirements") or rule.get("documents") or []
    official_req = str(rule.get("official_requirement") or rule.get("description") or label)

    # Household-member scoped evaluation (ANY_MEMBER / ALL_MEMBERS / SPECIFIC_RELATIONSHIP)
    if scope in {"ANY_MEMBER", "ALL_MEMBERS", "SPECIFIC_RELATIONSHIP"} and household_members is not None:
        rel_filter = str(rule.get("relationship") or "").strip().lower()
        candidates = (
            [m for m in household_members if str(m.get("relationship") or "").strip().lower() == rel_filter]
            if scope == "SPECIFIC_RELATIONSHIP" and rel_filter
            else household_members
        )
        if not candidates:
            return {
                "field": field,
                "label": label,
                "mandatory": mandatory,
                "scope": scope,
                "official_requirement": official_req,
                "supplied_information": None,
                "source": "household_members",
                "evaluation_status": CRITERION_UNVERIFIED,
                "explanation": "No matching household member found to evaluate this condition.",
                "evidence_requirements": evidence,
                "next_action": "Add or update the relevant household member.",
            }
        op_name = str(rule.get("operator") or ("GTE" if "min" in rule else "LTE" if "max" in rule else "EQ"))
        exp_val = rule.get("expected_value", rule.get("min", rule.get("max", rule.get("eq"))))
        matched_members: list[str] = []
        failed_members: list[str] = []
        unknown_members: list[str] = []
        for m in candidates:
            m_name = str(m.get("name") or m.get("id") or "Member")
            if field not in m or m[field] in (None, ""):
                unknown_members.append(m_name)
                continue
            ok, _ = _check_operator(op_name, m[field], exp_val)
            if ok:
                matched_members.append(m_name)
            else:
                failed_members.append(m_name)

        if scope in {"ANY_MEMBER", "SPECIFIC_RELATIONSHIP"}:
            if matched_members:
                return {
                    "field": field,
                    "label": label,
                    "mandatory": mandatory,
                    "scope": scope,
                    "matched_member": matched_members[0],
                    "official_requirement": official_req,
                    "supplied_information": f"Qualified member: {matched_members[0]}",
                    "source": "household_member",
                    "evaluation_status": CRITERION_MATCHED,
                    "explanation": f"Satisfied by household member '{matched_members[0]}'.",
                    "evidence_requirements": evidence,
                    "next_action": "Proceed to document readiness.",
                }
            if unknown_members:
                return {
                    "field": field,
                    "label": label,
                    "mandatory": mandatory,
                    "scope": scope,
                    "official_requirement": official_req,
                    "supplied_information": None,
                    "source": "household_member_missing",
                    "evaluation_status": CRITERION_UNVERIFIED,
                    "explanation": f"Missing '{field}' for household member(s): {', '.join(unknown_members)}.",
                    "evidence_requirements": evidence,
                    "next_action": "Update household member details.",
                }
            return {
                "field": field,
                "label": label,
                "mandatory": mandatory,
                "scope": scope,
                "official_requirement": official_req,
                "supplied_information": f"Checked: {', '.join(failed_members)}",
                "source": "household_member",
                "evaluation_status": CRITERION_NOT_MATCHED,
                "explanation": "No qualifying household member satisfied this condition.",
                "evidence_requirements": evidence,
                "next_action": "Condition not met by household members.",
            }

        # ALL_MEMBERS scope
        if failed_members:
            return {
                "field": field,
                "label": label,
                "mandatory": mandatory,
                "scope": scope,
                "official_requirement": official_req,
                "supplied_information": f"Failed: {', '.join(failed_members)}",
                "source": "household_members",
                "evaluation_status": CRITERION_NOT_MATCHED,
                "explanation": f"Household member(s) did not satisfy condition: {', '.join(failed_members)}.",
                "evidence_requirements": evidence,
                "next_action": "All household members must satisfy this condition.",
            }
        if unknown_members:
            return {
                "field": field,
                "label": label,
                "mandatory": mandatory,
                "scope": scope,
                "official_requirement": official_req,
                "supplied_information": None,
                "source": "household_member_missing",
                "evaluation_status": CRITERION_UNVERIFIED,
                "explanation": f"Missing '{field}' for household member(s): {', '.join(unknown_members)}.",
                "evidence_requirements": evidence,
                "next_action": "Update all household member details.",
            }
        return {
            "field": field,
            "label": label,
            "mandatory": mandatory,
            "scope": scope,
            "matched_member": ", ".join(matched_members),
            "official_requirement": official_req,
            "supplied_information": f"All {len(matched_members)} member(s) qualified",
            "source": "household_members",
            "evaluation_status": CRITERION_MATCHED,
            "explanation": f"All {len(matched_members)} household member(s) satisfied this condition.",
            "evidence_requirements": evidence,
            "next_action": "Proceed to document readiness.",
        }

    if doc_conflicts and field in doc_conflicts:
        return {
            "field": field,
            "label": label,
            "mandatory": mandatory,
            "official_requirement": official_req,
            "supplied_information": f"conflicting_docs={doc_conflicts[field]}",
            "source": "cross_document_conflict",
            "evaluation_status": CRITERION_CONFLICTING,
            "explanation": f"Uploaded documents contain conflicting values for '{label}': {doc_conflicts[field]}.",
            "evidence_requirements": evidence,
            "next_action": "Upload a single authoritative document or resolve the discrepancy.",
        }

    if field == "age" and fact_precisions and fact_precisions.get("birth_year") == "year_only" and "age" not in profile_facts and "age" not in answers:
        return {
            "field": field,
            "label": label,
            "mandatory": mandatory,
            "official_requirement": official_req,
            "supplied_information": f"birth_year={profile_facts.get('birth_year')} (year only)",
            "source": "document_year_only",
            "evaluation_status": CRITERION_UNVERIFIED,
            "explanation": "Only birth year is available; exact age on the scheme reference date cannot be established.",
            "evidence_requirements": evidence,
            "next_action": "Upload a document with full date of birth (e.g., Birth Certificate or full-DOB Aadhaar).",
        }

    has_profile = field in profile_facts and profile_facts[field] not in (None, "")
    has_answer = field in answers and answers[field] not in (None, "")

    if has_answer and str(answers[field]).strip().lower() == "unsure":
        return {
            "field": field,
            "label": label,
            "mandatory": mandatory,
            "official_requirement": official_req,
            "supplied_information": "Not Sure",
            "source": "citizen_answer",
            "evaluation_status": CRITERION_UNVERIFIED,
            "explanation": "Citizen selected 'Not Sure'; requires clarification or supporting document.",
            "evidence_requirements": evidence,
            "next_action": "Clarify this detail or upload a supporting document.",
        }

    if has_profile and has_answer:
        p_val = profile_facts[field]
        a_val = answers[field]
        if str(p_val).strip().lower() != str(a_val).strip().lower():
            return {
                "field": field,
                "label": label,
                "mandatory": mandatory,
                "official_requirement": official_req,
                "supplied_information": f"profile={p_val}, answer={a_val}",
                "source": "profile_vs_answer",
                "evaluation_status": CRITERION_CONFLICTING,
                "explanation": f"Conflicting values between profile ({p_val}) and answer ({a_val}).",
                "evidence_requirements": evidence,
                "next_action": "Resolve the conflicting information in your profile or answers.",
            }

    if has_answer:
        val = answers[field]
        source = "citizen_answer"
    elif has_profile:
        val = profile_facts[field]
        source = "citizen_profile"
    else:
        return {
            "field": field,
            "label": label,
            "mandatory": mandatory,
            "official_requirement": official_req,
            "supplied_information": None,
            "source": "missing",
            "evaluation_status": CRITERION_UNVERIFIED,
            "explanation": f"Required information '{label}' has not been supplied.",
            "evidence_requirements": evidence,
            "next_action": f"Provide '{label}' in your profile or questionnaire.",
        }

    matched = True
    reason = "Condition satisfied."

    if "operator" in rule and "expected_value" in rule:
        matched, reason = _check_operator(str(rule["operator"]), val, rule["expected_value"])
    else:
        try:
            if "min" in rule and rule["min"] is not None:
                if float(val) < float(rule["min"]):
                    matched = False
                    reason = f"Value {val} is below minimum {rule['min']}."
            if matched and "max" in rule and rule["max"] is not None:
                if float(val) > float(rule["max"]):
                    matched = False
                    reason = f"Value {val} exceeds maximum {rule['max']}."
        except (TypeError, ValueError):
            matched = False
            reason = f"Value '{val}' is not a valid number for threshold comparison."

    if matched and "eq" in rule and rule["eq"] is not None:
        if str(val).strip().lower() != str(rule["eq"]).strip().lower():
            matched = False
            reason = f"Expected '{rule['eq']}', got '{val}'."

    if matched and "neq" in rule and rule["neq"] is not None:
        if str(val).strip().lower() == str(rule["neq"]).strip().lower():
            matched = False
            reason = f"Value '{val}' is excluded."

    if matched and "in" in rule and isinstance(rule["in"], list):
        allowed = {str(x).strip().lower() for x in rule["in"]}
        if str(val).strip().lower() not in allowed:
            matched = False
            reason = f"Value '{val}' is not in allowed values {rule['in']}."

    if matched and "not_in" in rule and isinstance(rule["not_in"], list):
        disallowed = {str(x).strip().lower() for x in rule["not_in"]}
        if str(val).strip().lower() in disallowed:
            matched = False
            reason = f"Value '{val}' is in excluded values {rule['not_in']}."

    status = CRITERION_MATCHED if matched else CRITERION_NOT_MATCHED
    return {
        "field": field,
        "label": label,
        "mandatory": mandatory,
        "official_requirement": official_req,
        "supplied_information": val,
        "source": source,
        "evaluation_status": status,
        "explanation": reason,
        "evidence_requirements": evidence,
        "next_action": "Proceed to document readiness." if matched else "Condition not met under current rules.",
    }


def _evaluate_group(
    node: dict[str, Any],
    profile_facts: dict[str, Any],
    answers: dict[str, Any],
    doc_conflicts: dict[str, list[Any]] | None = None,
    fact_precisions: dict[str, str] | None = None,
    household_members: list[dict[str, Any]] | None = None,
) -> tuple[str, list[dict[str, Any]]]:
    op = str(node.get("operator", "AND")).upper()
    children = node.get("conditions") or []
    if not children:
        res = _evaluate_leaf(node, profile_facts, answers, doc_conflicts, fact_precisions, household_members)
        return res["evaluation_status"], [res]

    child_statuses: list[str] = []
    flat_results: list[dict[str, Any]] = []
    for child in children:
        if "conditions" in child:
            st, sub = _evaluate_group(child, profile_facts, answers, doc_conflicts, fact_precisions, household_members)
            child_statuses.append(st)
            flat_results.extend(sub)
        else:
            res = _evaluate_leaf(child, profile_facts, answers, doc_conflicts, fact_precisions, household_members)
            child_statuses.append(res["evaluation_status"])
            flat_results.extend([res])

    if op == "NOT":
        st = child_statuses[0]
        if st == CRITERION_MATCHED:
            return CRITERION_NOT_MATCHED, flat_results
        if st == CRITERION_NOT_MATCHED:
            return CRITERION_MATCHED, flat_results
        return st, flat_results

    if op == "OR":
        if CRITERION_MATCHED in child_statuses:
            return CRITERION_MATCHED, flat_results
        if CRITERION_CONFLICTING in child_statuses:
            return CRITERION_CONFLICTING, flat_results
        if CRITERION_UNVERIFIED in child_statuses:
            return CRITERION_UNVERIFIED, flat_results
        return CRITERION_NOT_MATCHED, flat_results

    # Default AND
    if CRITERION_NOT_MATCHED in child_statuses:
        return CRITERION_NOT_MATCHED, flat_results
    if CRITERION_CONFLICTING in child_statuses:
        return CRITERION_CONFLICTING, flat_results
    if CRITERION_UNVERIFIED in child_statuses:
        return CRITERION_UNVERIFIED, flat_results
    return CRITERION_MATCHED, flat_results


def evaluate_scheme(
    rules: list[dict[str, Any]],
    profile_data: dict[str, Any] | None = None,
    household_data: dict[str, Any] | None = None,
    answers: dict[str, Any] | None = None,
    doc_facts: dict[str, Any] | None = None,
    doc_conflicts: dict[str, list[Any]] | None = None,
    fact_precisions: dict[str, str] | None = None,
    mandatory_evidence_satisfied: bool = True,
    missing_mandatory_evidence: list[str] | None = None,
    reference_date: date | None = None,
    household_members: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    merged_profile = dict(profile_data or {})
    if doc_facts:
        for k, v in doc_facts.items():
            if k not in merged_profile or merged_profile[k] in (None, ""):
                merged_profile[k] = v

    profile_facts = build_fact_snapshot(merged_profile, household_data, None, reference_date=reference_date)
    ans = answers or {}
    full_snapshot = build_fact_snapshot(merged_profile, household_data, ans, reference_date=reference_date)

    if not rules:
        return {
            "overall_outcome": OUTCOME_REQUIRES_VERIFICATION,
            "criterion_results": [],
            "fact_snapshot": full_snapshot,
        }

    all_results: list[dict[str, Any]] = []
    mandatory_failed = False
    has_conflict = False
    has_unverified = False
    optional_failed = False

    for rule in rules:
        if "conditions" in rule:
            group_status, group_results = _evaluate_group(
                rule, profile_facts, ans, doc_conflicts, fact_precisions, household_members
            )
            all_results.extend(group_results)
            mandatory = bool(rule.get("mandatory", True))
            if group_status == CRITERION_NOT_MATCHED and mandatory:
                mandatory_failed = True
            elif group_status == CRITERION_NOT_MATCHED and not mandatory:
                optional_failed = True
            elif group_status == CRITERION_CONFLICTING and mandatory:
                has_conflict = True
            elif group_status == CRITERION_UNVERIFIED and mandatory:
                has_unverified = True
        else:
            res = _evaluate_leaf(rule, profile_facts, ans, doc_conflicts, fact_precisions, household_members)
            all_results.append(res)
            st = res["evaluation_status"]
            if st == CRITERION_NOT_MATCHED and res["mandatory"]:
                mandatory_failed = True
            elif st == CRITERION_NOT_MATCHED and not res["mandatory"]:
                optional_failed = True
            elif st == CRITERION_CONFLICTING and res["mandatory"]:
                has_conflict = True
            elif st == CRITERION_UNVERIFIED and res["mandatory"]:
                has_unverified = True

    if mandatory_failed:
        outcome = OUTCOME_NOT_ELIGIBLE
    elif has_conflict:
        outcome = OUTCOME_CONFLICTING
    elif has_unverified or not mandatory_evidence_satisfied:
        outcome = OUTCOME_INSUFFICIENT
    elif optional_failed:
        outcome = OUTCOME_CONDITIONAL
    else:
        outcome = OUTCOME_POTENTIALLY_ELIGIBLE

    if not mandatory_evidence_satisfied and missing_mandatory_evidence:
        all_results.append({
            "field": "mandatory_evidence",
            "label": "Mandatory Supporting Documents",
            "mandatory": True,
            "official_requirement": f"Required documents: {', '.join(missing_mandatory_evidence)}",
            "supplied_information": None,
            "source": "document_readiness",
            "evaluation_status": CRITERION_UNVERIFIED,
            "explanation": f"Mandatory evidence missing or unverified: {', '.join(missing_mandatory_evidence)}.",
            "evidence_requirements": missing_mandatory_evidence,
            "next_action": "Upload valid supporting documents for all mandatory requirements.",
        })

    return {
        "overall_outcome": outcome,
        "criterion_results": all_results,
        "fact_snapshot": full_snapshot,
    }


def evaluate_catalogue_criteria(
    criteria_list: list[dict[str, Any]],
    exclusions: list[str] | None = None,
    jurisdiction_level: str = "TAMIL_NADU",
    profile_data: dict[str, Any] | None = None,
    household_data: dict[str, Any] | None = None,
    doc_facts: dict[str, Any] | None = None,
    doc_conflicts: dict[str, list[Any]] | None = None,
    household_members: list[dict[str, Any]] | None = None,
    member_answers: dict[str, str] | None = None,
    normalized_criteria: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Evaluate catalogue natural-language eligibility criteria deterministically for a citizen + household."""
    from app.services.criteria_intelligence import extract_normalized_criteria

    merged_profile = dict(profile_data or {})
    if doc_facts:
        for k, v in doc_facts.items():
            if k not in merged_profile or merged_profile[k] in (None, ""):
                merged_profile[k] = v

    facts = build_fact_snapshot(merged_profile, household_data, None)
    answers_map = {str(k): str(v).strip().lower() for k, v in (member_answers or {}).items() if v is not None}

    effective_criteria = normalized_criteria if normalized_criteria is not None else extract_normalized_criteria(
        "catalogue", criteria_list, exclusions=None, jurisdiction_level=jurisdiction_level
    )
    if not effective_criteria and not criteria_list:
        return {
            "overall_outcome": OUTCOME_UNCONFIGURED,
            "criterion_results": [],
            "fact_snapshot": facts,
        }

    if doc_conflicts:
        conflict_results = [
            {
                "field": k,
                "label": k,
                "mandatory": True,
                "evaluation_status": CRITERION_CONFLICTING,
                "explanation": f"Conflicting document values for '{k}': {vals}.",
            }
            for k, vals in doc_conflicts.items()
        ]
        return {
            "overall_outcome": OUTCOME_CONFLICTING,
            "criterion_results": conflict_results,
            "fact_snapshot": facts,
        }

    members = household_members or []
    results: list[dict[str, Any]] = []
    mandatory_failed = False
    has_unverified = False

    occ = str(facts.get("occupation_type") or facts.get("occupation") or "").strip().lower()
    is_student = bool(facts.get("is_student_enrolled")) or occ == "student"
    gender = str(facts.get("gender") or "").strip().lower()
    marital = str(facts.get("marital_status") or "").strip().lower()
    cat = str(facts.get("social_category") or "").strip().lower()
    state_val = str(facts.get("state") or "").strip().lower()
    district_val = str(facts.get("district") or "").strip()
    area_type = str(facts.get("area_type") or "").strip().lower()
    raw_income = facts.get("annual_income") if facts.get("annual_income") is not None else facts.get("household_income")
    raw_age = facts.get("age")
    raw_land = facts.get("land_holding_acres")

    all_text = " ".join(str(c.get("label") or c.get("requirement_en") or "") for c in effective_criteria).lower()
    explicit_no_domicile = bool(
        re.search(
            r"\b(no\s+(?:domicile|residence)\s+(?:restriction|condition|test)|no\s+requirement\s+to\s+be\s+a\s+tamil\s+nadu\s+resident|no\s+tamil\s+nadu\s+residence|available\s+nationally)\b",
            all_text,
        )
    )

    has_conflict = False
    for c in effective_criteria:
        if c.get("normalized_type") == "exclusion" and c.get("criterion_key") != "previous_benefit_receipt":
            continue
        cond = str(c.get("label") or c.get("requirement_en") or "").strip()
        if not cond:
            continue
        lower = cond.lower()
        mandatory = bool(c.get("mandatory", True))
        criterion_key = str(c.get("criterion_key") or "criterion")

        if re.match(r"^(?:preference|priority\s+(?:will\s+be\s+)?given|preferential|subject\s+to\s+availability)\b", lower):
            mandatory = False

        # Skip pure application procedures / document submission steps
        has_substantive = bool(
            re.search(
                r"\b(income|earning|annual|lakh|rs\.?|₹|age|aged|years?|senior\s+citizen|sc|st|scheduled\s+caste|scheduled\s+tribe|adi\s+dravidar|mbc|bc|dnc|obc|woman|women|female|girl|girls|widow|farmer|student|studying|enrolled|higher\s+education|undergraduate|postgraduate|disab|bpl|tamil\s*nadu|domicile|resident|rural|urban|landholding|acres?|hectares?|unemployed|government\s+employee|not\s+a\s+government)\b",
                lower,
            )
        )
        if not has_substantive and re.search(
            r"\b(apply\s+(?:online|through|via|at)|e-?sevai|portal|submit\s+(?:the\s+)?(?:application|form)|contact\s+(?:the\s+)?(?:district|taluk|ward)|complete\s+(?:the\s+)?application|upload|attach)\b",
            lower,
        ):
            continue
        if not re.search(r"\b(exceed|not\s+exceed|below|above|rs\.?|₹|lakh|\d)\b", lower) and re.search(
            r"\b(submit|upload|attach|produce|provide|obtain)\b.*\b(certificate|copy|passbook|aadhaar|ration\s+card|identity\s+proof|bonafide|signature|photocopy|challan|receipt)\b",
            lower,
        ):
            continue

        status: str | None = None
        explanation = ""

        # 1. Open-access / no-restriction
        if re.search(
            r"\b(no\s+eligibility|no\s+income,\s*residence|serves\s+anyone|open\s+to\s+all|all\s+citizens|all\s+categories|no\s+age\s+limit|no\s+income\s+(?:limit|ceiling|test)|irrespective\s+of\s+income|citizen\s+of\s+india|indian\s+citizen)\b",
            lower,
        ) or re.search(r"\bpays\s+the\s+(?:menu\s+)?price\s+at\s+the\s+counter\b", lower):
            status = CRITERION_MATCHED
            explanation = "Open / unrestricted eligibility condition satisfied."

        # 2. Income limit
        if status is None and re.search(r"\b(income|earning|annual|lakh|rs\.?|₹)\b", lower):
            lakh_m = re.search(r"(\d+(?:\.\d+)?)\s*lakh", lower)
            rs_m = re.search(r"(?:₹|rs\.?|inr)\s*([0-9,]{4,10})", lower)
            limit: float | None = None
            if lakh_m:
                limit = float(lakh_m.group(1)) * 100000.0
            elif rs_m:
                limit = float(rs_m.group(1).replace(",", ""))
                if re.search(r"per\s+month|monthly", lower) and limit < 100000:
                    limit *= 12.0
            if limit is not None and raw_income is not None:
                inc = float(raw_income)
                ok = inc <= limit
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = (
                    f"Annual income (₹{int(inc):,}) is within ₹{int(limit):,}."
                    if ok
                    else f"Annual income (₹{int(inc):,}) exceeds ₹{int(limit):,}."
                )

        # 3. Age (applicant or household member)
        if status is None and re.search(
            r"\b(age|aged|senior\s+citizen|\d{1,2}\s*(?:to|-|–|and)\s*\d{1,2}\s*years?|(?:above|minimum|at\s+least|>=|below|under|up\s+to|maximum|<=)\s*\d{1,2}\s*years?|\d{1,2}\s*years?\s*(?:and\s+above|or\s+above|\+))\b",
            lower,
        ):
            range_m = re.search(r"(\d{1,2})\s*(?:to|-|–|and)\s*(\d{1,2})\s*years", lower)
            min_m = re.search(r"(?:above|minimum|at\s+least|>=|aged|completed)\s*(\d{1,2})\s*years", lower) or re.search(
                r"(\d{1,2})\s*years?\s*(?:and\s+above|or\s+above|\+)", lower
            )
            max_m = re.search(r"(?:below|under|up\s+to|maximum|<=)\s*(\d{1,2})\s*years", lower)
            min_age = int(range_m.group(1)) if range_m else (int(min_m.group(1)) if min_m else (60 if "senior citizen" in lower else None))
            max_age = int(range_m.group(2)) if range_m else (int(max_m.group(1)) if max_m else None)

            if min_age is not None or max_age is not None:
                def _age_ok(a: int) -> bool:
                    return (min_age is None or a >= min_age) and (max_age is None or a <= max_age)

                is_member_eligible = bool(re.search(r"\b(member|parent|senior|child|daughter|son|dependent)\b", lower))
                qual_m = (
                    next((m for m in members if isinstance(m.get("age"), int) and _age_ok(m["age"])), None)
                    if is_member_eligible
                    else None
                )
                if raw_age is not None:
                    a_int = int(raw_age)
                    if _age_ok(a_int):
                        status = CRITERION_MATCHED
                        explanation = f"Age ({a_int}) satisfies requirement."
                    elif qual_m:
                        status = CRITERION_MATCHED
                        explanation = f"Satisfied by household member {qual_m.get('name')} ({qual_m.get('age')} yrs)."
                    else:
                        status = CRITERION_NOT_MATCHED
                        explanation = f"Age ({a_int}) does not meet required range."

        # 4. Social category
        if status is None and re.search(r"\b(sc|st|scheduled\s+caste|scheduled\s+tribe|adi\s+dravidar|mbc|bc|dnc|obc|backward\s+class|general|oc)\b", lower):
            if cat:
                allowed: set[str] = set()
                if re.search(r"\b(sc|scheduled\s+caste|adi\s+dravidar)\b", lower):
                    allowed.add("sc")
                if re.search(r"\b(st|scheduled\s+tribe)\b", lower):
                    allowed.add("st")
                if re.search(r"\b(mbc|most\s+backward)\b", lower):
                    allowed.update({"mbc", "mbc_dnc"})
                if re.search(r"\b(bc|backward\s+class)\b", lower):
                    allowed.add("bc")
                if re.search(r"\b(dnc|denotified)\b", lower):
                    allowed.update({"dnc", "mbc_dnc"})
                if re.search(r"\bobc\b", lower):
                    allowed.add("obc")
                if re.search(r"\b(general|oc)\b", lower):
                    allowed.update({"general", "oc"})
                if allowed:
                    ok = cat in allowed
                    status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                    explanation = f"Category ({cat.upper()}) matches." if ok else f"Category ({cat.upper()}) not in {sorted(allowed)}."

        # 5. Gender / Widow
        if status is None and re.search(r"\b(widow|widowed|destitute\s+widow)\b", lower):
            if gender == "male":
                status = CRITERION_NOT_MATCHED
                explanation = "Applies to widows."
            elif marital:
                ok = marital == "widowed"
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Widow status matches." if ok else "Applies to widows."
        elif status is None and re.search(r"\b(woman|women|female|girl|girls|daughter|pregnant|lactating)\b", lower):
            has_female_member = any(str(m.get("gender") or "").lower() == "female" for m in members)
            if gender:
                ok = gender == "female" or (bool(re.search(r"\b(girl|daughter)\b", lower)) and has_female_member)
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Gender requirement satisfied." if ok else "Applies to female beneficiaries."

        # 6. Occupation / Farmer / Student / Unemployed
        if status is None and re.search(r"\b(farmer|agriculturist|cultivator|small\s+and\s+marginal)\b", lower):
            if occ:
                allows_agri = bool(re.search(r"\b(agricultural\s+labou?r|farm\s+worker)\b", lower))
                ok = occ == "farmer" or (allows_agri and occ == "agricultural_labour")
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Occupation matches." if ok else f"Occupation ({occ}) is not Farmer."
        elif (
            status is None
            and criterion_key not in {"institution_type", "previous_benefit_receipt", "welfare_board_registration"}
            and re.search(
                r"\b(student|enrolled|studying|school|college|higher\s+education|undergraduate|postgraduate|ug|pg|degree|diploma|iti|polytechnic|pre[\s-]?matric|post[\s-]?matric)\b",
                lower,
            )
        ):
            if occ or is_student:
                student_member = next(
                    (
                        m
                        for m in members
                        if str(m.get("relationship") or "").lower() in {"son", "daughter", "child"}
                        and isinstance(m.get("age"), int)
                        and 5 <= m["age"] <= 25
                    ),
                    None,
                )
                if is_student:
                    status = CRITERION_MATCHED
                    explanation = "Applicant is an enrolled student."
                elif student_member and re.search(r"\b(child|daughter|son|ward|family|household)\b", lower):
                    status = CRITERION_MATCHED
                    explanation = f"Household member {student_member.get('name')} is a student."
                else:
                    status = CRITERION_NOT_MATCHED
                    explanation = "Requires student enrolment."
        elif status is None and not re.search(r"\b(parent|parents|father|mother|guardian)\b", lower) and re.search(
            r"\b(not\s+(?:a\s+)?government\s+(?:employee|servant)|non[\s-]?government|excluding\s+government|should\s+not\s+be\s+(?:a\s+)?government)\b",
            lower,
        ):
            if occ:
                ok = occ != "government"
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Not a government employee." if ok else "Government employees are excluded."
        elif status is None and re.search(r"\b(unemployed|jobless|seeking\s+employment)\b", lower):
            if occ:
                ok = occ == "unemployed"
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Occupation is Unemployed." if ok else f"Occupation ({occ}) is not Unemployed."

        # 7. Disability / BPL / Ration Card / Landholding / Residency / Rural-Urban
        if status is None and re.search(r"\b(disab|differently[\s-]?abled|handicapped|udid)\b", lower) and "differently_abled" in facts:
            ok = bool(facts.get("differently_abled"))
            status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
            explanation = "Disability condition satisfied." if ok else "Applies to persons with disability."
        if status is None and re.search(r"\b(bpl|below\s+poverty\s+line)\b", lower) and "bpl_status" in facts:
            ok = bool(facts.get("bpl_status"))
            status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
            explanation = "BPL status confirmed." if ok else "Requires BPL status."
        if status is None and re.search(r"\b(ration\s+card|smart\s+card|family\s+card)\b", lower) and "has_ration_card" in facts:
            ok = bool(facts.get("has_ration_card"))
            status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
            explanation = "Ration card recorded in household." if ok else "Requires Smart Family Ration Card."
        if status is None and re.search(r"\b(acres?|hectares?|landholding|land\s+holding)\b", lower) and raw_land is not None:
            acre_m = re.search(r"(\d+(?:\.\d+)?)\s*acres?", lower)
            hect_m = re.search(r"(\d+(?:\.\d+)?)\s*hectares?", lower)
            max_acres = float(acre_m.group(1)) if acre_m else (float(hect_m.group(1)) * 2.47105 if hect_m else None)
            if max_acres is not None:
                ok = float(raw_land) <= max_acres
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = f"Landholding ({raw_land} acres) within {max_acres:.1f}-acre limit." if ok else f"Landholding ({raw_land} acres) exceeds limit."
        if status is None and not explicit_no_domicile and re.search(r"\b(tamil\s*nadu|domicile|resident|nativity)\b", lower):
            if "tamil nadu" in state_val or (state_val == "" and district_val != ""):
                status = CRITERION_MATCHED
                explanation = "Tamil Nadu residency satisfied by household address."
            elif state_val and "tamil nadu" not in state_val:
                status = CRITERION_NOT_MATCHED
                explanation = "Household state is outside Tamil Nadu."
        if status is None and area_type:
            if re.search(r"\b(rural\s+area|rural\s+household|village\s+panchayat|gram\s+panchayat)\b", lower) and "urban" not in lower:
                ok = area_type == "rural"
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Rural household matches." if ok else "Applies to rural households."
            elif re.search(r"\b(urban\s+area|municipality|municipal\s+corporation|town\s+panchayat)\b", lower) and "rural" not in lower:
                ok = area_type == "urban"
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = "Urban household matches." if ok else "Applies to urban households."

        if status is None and criterion_key in answers_map:
            ans_val = answers_map[criterion_key]
            if ans_val == "unsure":
                status = CRITERION_UNVERIFIED
                explanation = "Marked as Not Sure; clarification or supporting document needed."
            elif criterion_key == "institution_type":
                if "government" in lower and "aided" in lower:
                    ok = ans_val in {"government", "government_aided"}
                elif "government" in lower:
                    ok = ans_val == "government"
                else:
                    ok = ans_val in {"government", "government_aided", "private"}
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = (
                    f"Institution type ({ans_val}) satisfies requirement (user-declared)."
                    if ok
                    else f"Institution type ({ans_val}) does not meet requirement."
                )
            elif criterion_key == "previous_benefit_receipt":
                ok = ans_val == "no"
                status = CRITERION_MATCHED if ok else CRITERION_NOT_MATCHED
                explanation = (
                    "Confirmed no prior receipt of this benefit (user-declared)."
                    if ok
                    else "Previously received benefit; excluded under scheme rule."
                )
            elif ans_val in {"yes", "no"}:
                status = CRITERION_MATCHED if ans_val == "yes" else CRITERION_NOT_MATCHED
                explanation = (
                    "Condition confirmed by citizen answer (user-declared)."
                    if ans_val == "yes"
                    else "Citizen indicated condition is not met."
                )

        if status is not None and criterion_key in answers_map and doc_facts and criterion_key in doc_facts:
            ans_val = answers_map[criterion_key]
            doc_val = str(doc_facts[criterion_key]).strip().lower()
            if ans_val not in {"unsure", doc_val} and ans_val != str(status == CRITERION_MATCHED).lower():
                if criterion_key in {"annual_income", "age", "social_category", "land_holding_acres"}:
                    status = CRITERION_CONFLICTING
                    has_conflict = True
                    explanation = f"Conflict: submitted answer ({ans_val}) disagrees with verified document fact ({doc_val})."

        if status is None:
            status = CRITERION_UNVERIFIED
            explanation = f"Information needed to verify: {cond}"

        if status == CRITERION_CONFLICTING and mandatory:
            has_conflict = True
        elif status == CRITERION_NOT_MATCHED and mandatory:
            mandatory_failed = True
        elif status == CRITERION_UNVERIFIED and mandatory:
            has_unverified = True

        results.append({
            "field": criterion_key,
            "criterion_key": criterion_key,
            "label": cond,
            "mandatory": mandatory,
            "evaluation_status": status,
            "explanation": explanation,
            "provenance": c.get("verification_status", "extracted_unverified"),
        })

    if occ == "government" and exclusions:
        for ex in exclusions:
            if re.search(r"\bgovernment\s+(?:employee|servant)\b", ex, re.IGNORECASE):
                mandatory_failed = True
                results.append({
                    "field": "exclusion",
                    "criterion_key": "exclusion_govt",
                    "label": "Not a government employee",
                    "mandatory": True,
                    "evaluation_status": CRITERION_NOT_MATCHED,
                    "explanation": f"Excluded by scheme rule: {ex}",
                    "provenance": "scheme_exclusion",
                })
                break

    if has_conflict:
        outcome = OUTCOME_CONFLICTING
    elif mandatory_failed:
        outcome = OUTCOME_NOT_ELIGIBLE
    elif has_unverified:
        outcome = OUTCOME_INSUFFICIENT
    elif any(r["evaluation_status"] == CRITERION_NOT_MATCHED for r in results):
        outcome = OUTCOME_CONDITIONAL
    else:
        outcome = OUTCOME_POTENTIALLY_ELIGIBLE

    return {
        "overall_outcome": outcome,
        "criterion_results": results,
        "fact_snapshot": facts,
    }
