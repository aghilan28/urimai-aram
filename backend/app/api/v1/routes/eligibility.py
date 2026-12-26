from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.assessment import SchemeAssessment
from app.models.household import Household, HouseholdMember
from app.models.profile import CitizenProfile
from app.models.scheme import Scheme, SchemeRuleVersion
from app.models.user import User
from app.schemas.eligibility import (
    AssessSchemeRequest,
    AssessmentResponse,
    MultiAssessRequest,
    ReassessmentResponse,
)
from app.services.eligibility_engine import evaluate_scheme
from app.services.fact_graph import load_document_facts_and_conflicts, resolve_scheme_evidence

router = APIRouter(prefix="/eligibility", tags=["eligibility"])


def _load_citizen_facts(db: Session, user: User, household_id: UUID | None) -> tuple[dict, dict, list[dict]]:
    profile = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == user.id))
    profile_data: dict = {}
    if profile:
        profile_data = {
            col.name: getattr(profile, col.name)
            for col in profile.__table__.columns
            if col.name not in {"id", "user_id", "created_at", "updated_at"}
            and getattr(profile, col.name) is not None
        }
        if "occupation_type" in profile_data and "occupation" not in profile_data:
            profile_data["occupation"] = profile_data["occupation_type"]
        if "annual_income" in profile_data and "income" not in profile_data:
            profile_data["income"] = profile_data["annual_income"]

    household_data: dict = {}
    members_list: list[dict] = []
    hh = db.get(Household, household_id) if household_id else db.scalar(
        select(Household).where(Household.admin_user_id == user.id)
    )
    if hh:
        member_rows = db.scalars(
            select(HouseholdMember).where(HouseholdMember.household_id == hh.id)
        ).all()
        household_data = {
            "household_id": str(hh.id),
            "household_size": len(member_rows) or 1,
            "household_income": hh.annual_income,
            "annual_income": hh.annual_income,
            "state": hh.state,
            "district": hh.district,
            "area_type": hh.area_type,
            "housing_type": hh.housing_type,
            "has_ration_card": hh.has_ration_card,
            "ration_card_category": hh.ration_card_category,
        }
        for m in member_rows:
            members_list.append({
                "id": str(m.id),
                "name": m.name,
                "relationship": m.relation,
                "age": m.age,
                "gender": m.gender,
                "individual_income": m.individual_income,
            })
    return profile_data, household_data, members_list


def _get_active_rules(db: Session, scheme: Scheme) -> tuple[int, list[dict]]:
    published = db.scalar(
        select(SchemeRuleVersion)
        .where(SchemeRuleVersion.scheme_id == scheme.id, SchemeRuleVersion.status == "published")
        .order_by(SchemeRuleVersion.version_number.desc())
    )
    if published:
        return published.version_number, list(published.rules_json or [])
    return 1, list(scheme.rules_json or [])


@router.post("/assess/{scheme_id}", response_model=AssessmentResponse)
def assess_single_scheme(
    scheme_id: str,
    payload: AssessSchemeRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssessmentResponse:
    scheme = db.get(Scheme, scheme_id)
    if not scheme or not scheme.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")

    profile_data, household_data, household_members = _load_citizen_facts(db, user, payload.household_id)
    doc_facts, doc_conflicts, fact_precisions = load_document_facts_and_conflicts(db, user.id)
    evidence = resolve_scheme_evidence(db, user.id, scheme)
    rule_ver, rules = _get_active_rules(db, scheme)
    result = evaluate_scheme(
        rules,
        profile_data=profile_data,
        household_data=household_data,
        answers=payload.answers,
        doc_facts=doc_facts,
        doc_conflicts=doc_conflicts,
        fact_precisions=fact_precisions,
        mandatory_evidence_satisfied=evidence["mandatory_evidence_satisfied"],
        missing_mandatory_evidence=evidence["mandatory_unmet"],
        household_members=household_members,
    )

    assessment = SchemeAssessment(
        user_id=user.id,
        scheme_id=scheme.id,
        rule_version_number=rule_ver,
        overall_outcome=result["overall_outcome"],
        answers_json=payload.answers,
        fact_snapshot_json=result["fact_snapshot"],
        criterion_results_json=result["criterion_results"],
    )
    db.add(assessment)
    db.commit()
    db.refresh(assessment)
    return AssessmentResponse.model_validate(assessment)


@router.post("/assess-multi", response_model=list[AssessmentResponse])
def assess_multiple_schemes(
    payload: MultiAssessRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AssessmentResponse]:
    profile_data, household_data, household_members = _load_citizen_facts(db, user, payload.household_id)
    doc_facts, doc_conflicts, fact_precisions = load_document_facts_and_conflicts(db, user.id)
    responses: list[AssessmentResponse] = []

    for scheme_id in payload.scheme_ids:
        scheme = db.get(Scheme, scheme_id)
        if not scheme or not scheme.is_active:
            continue
        answers = payload.answers_by_scheme.get(scheme_id, {})
        evidence = resolve_scheme_evidence(db, user.id, scheme)
        rule_ver, rules = _get_active_rules(db, scheme)
        result = evaluate_scheme(
            rules,
            profile_data=profile_data,
            household_data=household_data,
            answers=answers,
            doc_facts=doc_facts,
            doc_conflicts=doc_conflicts,
            fact_precisions=fact_precisions,
            mandatory_evidence_satisfied=evidence["mandatory_evidence_satisfied"],
            missing_mandatory_evidence=evidence["mandatory_unmet"],
            household_members=household_members,
        )

        assessment = SchemeAssessment(
            user_id=user.id,
            scheme_id=scheme.id,
            rule_version_number=rule_ver,
            overall_outcome=result["overall_outcome"],
            answers_json=answers,
            fact_snapshot_json=result["fact_snapshot"],
            criterion_results_json=result["criterion_results"],
        )
        db.add(assessment)
        db.commit()
        db.refresh(assessment)
        responses.append(AssessmentResponse.model_validate(assessment))

    return responses


@router.get("/assessments", response_model=list[AssessmentResponse])
def list_my_assessments(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AssessmentResponse]:
    rows = db.scalars(
        select(SchemeAssessment)
        .where(SchemeAssessment.user_id == user.id)
        .order_by(SchemeAssessment.created_at.desc())
    ).all()
    return [AssessmentResponse.model_validate(r) for r in rows]


@router.get("/recommendations")
def get_authoritative_recommendations(
    household_id: UUID | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Authoritative backend recommendation endpoint evaluating persisted profile, household, and document facts."""
    profile_data, household_data, household_members = _load_citizen_facts(db, user, household_id)
    doc_facts, doc_conflicts, fact_precisions = load_document_facts_and_conflicts(db, user.id)
    schemes = db.scalars(select(Scheme).where(Scheme.is_active.is_(True))).all()

    items: list[dict] = []
    counts = {
        "total": 0,
        "potentially_eligible": 0,
        "not_eligible": 0,
        "insufficient_information": 0,
        "conflicting_information": 0,
        "conditional": 0,
        "unconfigured": 0,
    }
    for scheme in schemes:
        evidence = resolve_scheme_evidence(db, user.id, scheme)
        rule_ver, rules = _get_active_rules(db, scheme)
        if not rules:
            counts["total"] += 1
            counts["unconfigured"] += 1
            items.append({
                "scheme_id": scheme.id,
                "title_en": scheme.title_en,
                "overall_outcome": "UNCONFIGURED",
                "evidence_config_status": evidence["evidence_config_status"],
                "rule_version_number": rule_ver,
                "mandatory_count": 0,
                "optional_count": 0,
                "matched_count": 0,
                "failed_count": 0,
                "unknown_count": 0,
                "conflicting_count": 0,
                "criterion_results": [],
            })
            continue
        res = evaluate_scheme(
            rules,
            profile_data=profile_data,
            household_data=household_data,
            answers={},
            doc_facts=doc_facts,
            doc_conflicts=doc_conflicts,
            fact_precisions=fact_precisions,
            mandatory_evidence_satisfied=evidence["mandatory_evidence_satisfied"],
            missing_mandatory_evidence=evidence["mandatory_unmet"],
            household_members=household_members,
        )
        c_results = res["criterion_results"]
        outcome = res["overall_outcome"]
        counts["total"] += 1
        if outcome == "POTENTIALLY_ELIGIBLE":
            counts["potentially_eligible"] += 1
        elif outcome == "NOT_ELIGIBLE_KNOWN_RULES":
            counts["not_eligible"] += 1
        elif outcome == "CONFLICTING_INFORMATION":
            counts["conflicting_information"] += 1
        elif outcome == "CONDITIONAL":
            counts["conditional"] += 1
        else:
            counts["insufficient_information"] += 1
        items.append({
            "scheme_id": scheme.id,
            "title_en": scheme.title_en,
            "overall_outcome": outcome,
            "evidence_config_status": evidence["evidence_config_status"],
            "rule_version_number": rule_ver,
            "mandatory_count": sum(1 for c in c_results if c.get("mandatory", True)),
            "optional_count": sum(1 for c in c_results if not c.get("mandatory", True)),
            "matched_count": sum(1 for c in c_results if c.get("evaluation_status") == "MATCHED"),
            "failed_count": sum(1 for c in c_results if c.get("evaluation_status") == "NOT_MATCHED"),
            "unknown_count": sum(1 for c in c_results if c.get("evaluation_status") == "UNVERIFIED"),
            "conflicting_count": sum(1 for c in c_results if c.get("evaluation_status") == "CONFLICTING"),
            "criterion_results": c_results,
        })
    return {"total": len(items), "diagnostic": counts, "items": items}


@router.post("/assessments/{assessment_id}/reassess", response_model=ReassessmentResponse)
def reassess(
    assessment_id: UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReassessmentResponse:
    prev = db.get(SchemeAssessment, assessment_id)
    if not prev or prev.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Assessment not found")

    scheme = db.get(Scheme, prev.scheme_id)
    if not scheme:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")

    profile_data, household_data, household_members = _load_citizen_facts(db, user, None)
    doc_facts, doc_conflicts, fact_precisions = load_document_facts_and_conflicts(db, user.id)
    evidence = resolve_scheme_evidence(db, user.id, scheme)
    rule_ver, rules = _get_active_rules(db, scheme)
    result = evaluate_scheme(
        rules,
        profile_data=profile_data,
        household_data=household_data,
        answers=prev.answers_json,
        doc_facts=doc_facts,
        doc_conflicts=doc_conflicts,
        fact_precisions=fact_precisions,
        mandatory_evidence_satisfied=evidence["mandatory_evidence_satisfied"],
        missing_mandatory_evidence=evidence["mandatory_unmet"],
        household_members=household_members,
    )

    new_assessment = SchemeAssessment(
        user_id=user.id,
        scheme_id=scheme.id,
        rule_version_number=rule_ver,
        overall_outcome=result["overall_outcome"],
        answers_json=prev.answers_json,
        fact_snapshot_json=result["fact_snapshot"],
        criterion_results_json=result["criterion_results"],
    )
    db.add(new_assessment)
    db.commit()
    db.refresh(new_assessment)

    return ReassessmentResponse(
        previous_outcome=prev.overall_outcome,
        current_outcome=new_assessment.overall_outcome,
        changed=prev.overall_outcome != new_assessment.overall_outcome,
        assessment=AssessmentResponse.model_validate(new_assessment),
    )
