from datetime import datetime, timezone
import re

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.assessment import CitizenSchemeAnswer
from app.models.document import CitizenDocument
from app.models.household import Household, HouseholdJoinRequest, HouseholdMember
from app.models.profile import CitizenProfile
from app.models.scheme import Scheme, SchemeRuleVersion
from app.models.user import User
from app.schemas.household import (
    HouseholdCreateRequest,
    HouseholdInvitationResponse,
    HouseholdLookupResponse,
    HouseholdMemberCreateRequest,
    HouseholdMemberResponse,
    HouseholdMemberUpdateRequest,
    HouseholdResponse,
    HouseholdUpdateRequest,
    InvitationRespondRequest,
    JoinHouseholdRequest,
    JoinRequestDecision,
    JoinRequestResponse,
    MemberSchemeAnswerRequest,
)
from app.services.criteria_intelligence import (
    EXTRACTION_VERSION,
    build_dynamic_question,
    extract_normalized_criteria,
    validate_answer_value,
)
from app.services.eligibility_engine import (
    OUTCOME_CONDITIONAL,
    OUTCOME_CONFLICTING,
    OUTCOME_INSUFFICIENT,
    OUTCOME_NOT_ELIGIBLE,
    OUTCOME_POTENTIALLY_ELIGIBLE,
    evaluate_catalogue_criteria,
    evaluate_scheme,
)
from app.services.fact_graph import load_document_facts_and_conflicts, resolve_scheme_evidence

router = APIRouter(prefix="/households", tags=["households"])


def _has_household_scope(rules: list[dict]) -> bool:
    for r in rules:
        if str(r.get("scope", "")).upper() in {"HOUSEHOLD", "ANY_MEMBER", "ALL_MEMBERS"}:
            return True
        if isinstance(r.get("conditions"), list) and _has_household_scope(r["conditions"]):
            return True
    return False


def _normalize_phone(phone: str | None) -> str | None:
    if not phone:
        return None
    digits = re.sub(r"\D", "", phone)
    if len(digits) < 10:
        return None
    return f"+91{digits[-10:]}"


def _get_user_aadhaar_last4_set(db: Session, user: User) -> set[str]:
    found: set[str] = set()
    profile = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == user.id))
    if profile and profile.aadhaar_last4 and re.fullmatch(r"\d{4}", profile.aadhaar_last4):
        found.add(profile.aadhaar_last4)

    docs = db.scalars(select(CitizenDocument).where(CitizenDocument.user_id == user.id)).all()
    for d in docs:
        val_res = d.validation_results_json if isinstance(d.validation_results_json, dict) else {}
        detected = str(val_res.get("detected_doc_type") or d.doc_type or "").lower()
        if detected == "aadhaar" and d.processing_status == "verified":
            fields = d.extracted_fields_json if isinstance(d.extracted_fields_json, dict) else {}
            masked = str(fields.get("masked_aadhaar") or "")
            m = re.search(r"(\d{4})\s*$", masked)
            if m:
                found.add(m.group(1))
    return found


def _member_to_response(m: HouseholdMember) -> HouseholdMemberResponse:
    return HouseholdMemberResponse(
        id=m.id,
        household_id=m.household_id,
        user_id=m.user_id,
        name=m.name,
        name_ta=m.name_ta,
        relation=m.relation,
        age=m.age,
        gender=m.gender,
        phone=m.phone,
        social_category=m.social_category,
        individual_income=m.individual_income,
        status=m.status,
        invitation_status=m.invitation_status,
    )


def _household_to_response(h: Household, current_user_id: str | None = None) -> HouseholdResponse:
    return HouseholdResponse(
        id=h.id,
        admin_user_id=h.admin_user_id,
        is_admin=(h.admin_user_id == current_user_id) if current_user_id is not None else None,
        household_name=h.household_name,
        head_name=h.head_name,
        head_name_ta=h.head_name_ta,
        address=h.address,
        state=h.state,
        district=h.district,
        taluk=h.taluk,
        area_type=h.area_type,
        housing_type=h.housing_type,
        annual_income=h.annual_income,
        has_ration_card=h.has_ration_card,
        ration_card_category=h.ration_card_category,
        invite_code=h.invite_code,
        description=h.description,
        members=[_member_to_response(m) for m in h.members],
    )


def _join_request_to_response(db: Session, req: HouseholdJoinRequest) -> JoinRequestResponse:
    hh = db.get(Household, req.household_id)
    user = db.get(User, req.requester_user_id)
    prof = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == req.requester_user_id))
    return JoinRequestResponse(
        id=req.id,
        household_id=req.household_id,
        household_name=hh.household_name if hh else None,
        district=hh.district if hh else None,
        requester_user_id=req.requester_user_id,
        requester_name=(prof.full_name if prof and prof.full_name else (user.full_name if user else None)),
        requester_age=prof.age if prof else None,
        requester_gender=prof.gender if prof else None,
        requester_occupation=prof.occupation_type if prof else None,
        relation=req.relation,
        status=req.status,
        created_at=req.created_at,
        decided_at=req.decided_at,
    )


def _assert_household_access(household: Household, user: User, db: Session) -> None:
    if household.admin_user_id == user.id:
        return
    is_member = db.scalar(
        select(HouseholdMember)
        .where(HouseholdMember.household_id == household.id)
        .where(HouseholdMember.user_id == user.id)
    )
    if not is_member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have access to this household.",
        )


@router.get("", response_model=list[HouseholdResponse])
def list_my_households(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[HouseholdResponse]:
    """List only households administered by or containing the authenticated citizen."""
    member_hh_ids = select(HouseholdMember.household_id).where(HouseholdMember.user_id == current_user.id)
    households = db.scalars(
        select(Household).where(
            or_(
                Household.admin_user_id == current_user.id,
                Household.id.in_(member_hh_ids),
            )
        )
    ).all()
    return [_household_to_response(h, current_user.id) for h in households]


@router.post("", response_model=HouseholdResponse, status_code=status.HTTP_201_CREATED)
def create_household(
    payload: HouseholdCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HouseholdResponse:
    """Create a new household with the authenticated user as administrator."""
    household = Household(
        admin_user_id=current_user.id,
        **payload.model_dump(),
    )
    db.add(household)
    db.flush()

    prof = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == current_user.id))
    head_member = HouseholdMember(
        household_id=household.id,
        user_id=current_user.id,
        name=(prof.full_name if prof and prof.full_name else payload.head_name),
        name_ta=payload.head_name_ta,
        relation="Head",
        age=(prof.age if prof and prof.age is not None else 18),
        gender=(prof.gender if prof and prof.gender in {"Male", "Female", "Other"} else "Other"),
        phone=_normalize_phone(current_user.phone) or current_user.phone,
        aadhaar_last4=(prof.aadhaar_last4 if prof and prof.aadhaar_last4 else None),
        social_category=(prof.social_category if prof else None),
        individual_income=(prof.annual_income if prof else None),
        status="active",
        invitation_status="accepted",
    )
    db.add(head_member)
    db.commit()
    db.refresh(household)
    return _household_to_response(household, current_user.id)


@router.delete("/{household_id}")
def delete_household(
    household_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a household and its memberships (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can delete this household.",
        )

    db.delete(household)
    db.commit()
    return {"status": "deleted", "household_id": household_id}


@router.get("/lookup", response_model=HouseholdLookupResponse)
def lookup_household_by_code(
    invite_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HouseholdLookupResponse:
    """Safely look up a household by its invite code without exposing member PII."""
    _ = current_user
    code = invite_code.strip().upper()
    if len(code) < 4:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid household invite code.")
    household = db.scalar(select(Household).where(Household.invite_code == code))
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No household found for this invite code.")
    return HouseholdLookupResponse(
        household_id=household.id,
        household_name=household.household_name,
        head_name=household.head_name,
        district=household.district,
        state=household.state,
        member_count=len(household.members),
        invite_code=household.invite_code,
    )


@router.get("/join-requests/pending", response_model=list[JoinRequestResponse])
def list_pending_admin_join_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JoinRequestResponse]:
    """List all pending code-based join requests for households administered by the authenticated user."""
    admin_hh_ids = db.scalars(
        select(Household.id).where(Household.admin_user_id == current_user.id)
    ).all()
    if not admin_hh_ids:
        return []
    reqs = db.scalars(
        select(HouseholdJoinRequest)
        .where(
            HouseholdJoinRequest.household_id.in_(admin_hh_ids),
            HouseholdJoinRequest.status == "pending",
        )
        .order_by(HouseholdJoinRequest.created_at.desc())
    ).all()
    return [_join_request_to_response(db, r) for r in reqs]


@router.get("/join-requests/mine", response_model=list[JoinRequestResponse])
def list_my_join_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JoinRequestResponse]:
    """List join requests submitted by the authenticated user."""
    reqs = db.scalars(
        select(HouseholdJoinRequest)
        .where(HouseholdJoinRequest.requester_user_id == current_user.id)
        .order_by(HouseholdJoinRequest.created_at.desc())
    ).all()
    return [_join_request_to_response(db, r) for r in reqs]


@router.get("/invitations", response_model=list[HouseholdInvitationResponse])
def list_pending_invitations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[HouseholdInvitationResponse]:
    """Discover pending household invitations matching BOTH normalized phone and Aadhaar last-4."""
    norm_phone = _normalize_phone(current_user.phone)
    last4_set = _get_user_aadhaar_last4_set(db, current_user)
    if not norm_phone or not last4_set:
        return []

    rows = db.scalars(
        select(HouseholdMember).where(
            HouseholdMember.user_id.is_(None),
            HouseholdMember.invitation_status == "pending",
            HouseholdMember.phone == norm_phone,
            HouseholdMember.aadhaar_last4.in_(last4_set),
        )
    ).all()

    invitations: list[HouseholdInvitationResponse] = []
    for m in rows:
        hh = db.get(Household, m.household_id)
        if not hh:
            continue
        invitations.append(
            HouseholdInvitationResponse(
                member_id=m.id,
                household_id=hh.id,
                household_name=hh.household_name,
                head_name=hh.head_name,
                district=hh.district,
                relation=m.relation,
                member_name=m.name,
                invitation_status=m.invitation_status,
            )
        )
    return invitations


@router.post("/invitations/{member_id}/respond")
def respond_to_invitation(
    member_id: str,
    payload: InvitationRespondRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Accept or decline a pending household invitation after revalidating dual-factor identity."""
    member = db.get(HouseholdMember, member_id)
    if not member:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invitation not found.")
    if member.invitation_status != "pending" or member.user_id is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation is no longer pending.")

    norm_phone = _normalize_phone(current_user.phone)
    last4_set = _get_user_aadhaar_last4_set(db, current_user)
    if not norm_phone or norm_phone != member.phone or not member.aadhaar_last4 or member.aadhaar_last4 not in last4_set:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Identity verification failed: both phone number and Aadhaar last 4 digits must match.",
        )

    if payload.decision == "decline":
        res = db.execute(
            update(HouseholdMember)
            .where(
                HouseholdMember.id == member_id,
                HouseholdMember.invitation_status == "pending",
                HouseholdMember.user_id.is_(None),
            )
            .values(invitation_status="declined")
        )
        if res.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation is no longer pending.")
        db.commit()
        return {"status": "declined", "member_id": member.id, "household_id": member.household_id}

    existing_link = db.scalar(
        select(HouseholdMember).where(
            HouseholdMember.household_id == member.household_id,
            HouseholdMember.user_id == current_user.id,
        )
    )
    if existing_link:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You are already a member of this household.")

    try:
        res = db.execute(
            update(HouseholdMember)
            .where(
                HouseholdMember.id == member_id,
                HouseholdMember.invitation_status == "pending",
                HouseholdMember.user_id.is_(None),
            )
            .values(user_id=current_user.id, status="active", invitation_status="accepted")
        )
        if res.rowcount == 0:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Invitation is no longer pending.")
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You are already a member of this household.")

    hh = db.get(Household, member.household_id)
    return {
        "status": "accepted",
        "member_id": member.id,
        "household": _household_to_response(hh).model_dump() if hh else None,
    }


@router.get("/{household_id}", response_model=HouseholdResponse)
def get_household(
    household_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HouseholdResponse:
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    _assert_household_access(household, current_user, db)
    return _household_to_response(household, current_user.id)


@router.patch("/{household_id}", response_model=HouseholdResponse)
def update_household(
    household_id: str,
    payload: HouseholdUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HouseholdResponse:
    """Update persisted household details and ration card metadata (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can update household details.",
        )

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(household, field, value)

    db.commit()
    db.refresh(household)
    return _household_to_response(household, current_user.id)


@router.delete("/{household_id}")
def delete_household(
    household_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Delete a household and its memberships (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can delete this household.",
        )

    db.delete(household)
    db.commit()
    return {"status": "deleted", "household_id": household_id}


@router.post("/{household_id}/members", response_model=HouseholdMemberResponse, status_code=status.HTTP_201_CREATED)
def add_member(
    household_id: str,
    payload: HouseholdMemberCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HouseholdMemberResponse:
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can add members.",
        )

    norm_phone = _normalize_phone(payload.phone)
    if norm_phone:
        dup = db.scalar(
            select(HouseholdMember).where(
                HouseholdMember.household_id == household.id,
                HouseholdMember.phone == norm_phone,
                HouseholdMember.invitation_status != "declined",
            )
        )
        if dup:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A member or pending invitation with this phone number already exists in this household.",
            )

    inv_status = "pending" if (norm_phone and payload.aadhaar_last4) else "none"
    member_data = payload.model_dump()
    member_data["phone"] = norm_phone
    member = HouseholdMember(
        household_id=household.id,
        invitation_status=inv_status,
        **member_data,
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return _member_to_response(member)


@router.patch("/{household_id}/members/{member_id}", response_model=HouseholdMemberResponse)
def update_member(
    household_id: str,
    member_id: str,
    payload: HouseholdMemberUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> HouseholdMemberResponse:
    """Update an existing household member (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can update members.",
        )

    member = db.get(HouseholdMember, member_id)
    if not member or member.household_id != household.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household member not found.")

    updates = payload.model_dump(exclude_unset=True)
    if "phone" in updates:
        updates["phone"] = _normalize_phone(updates["phone"])
    for field, value in updates.items():
        setattr(member, field, value)

    db.commit()
    db.refresh(member)
    return _member_to_response(member)


@router.delete("/{household_id}/members/{member_id}")
def delete_member(
    household_id: str,
    member_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Remove a non-admin member from the household (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    member = db.get(HouseholdMember, member_id)
    if not member or member.household_id != household.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household member not found.")
    is_admin = household.admin_user_id == current_user.id
    is_self = member.user_id == current_user.id
    if not is_admin and not is_self:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can remove members.",
        )
    if member.user_id == household.admin_user_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot remove the household administrator from the household.",
        )

    db.delete(member)
    db.commit()
    return {"status": "deleted", "member_id": member_id}


@router.post("/{household_id}/leave")
def leave_household(
    household_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Allow a non-admin member to leave a household."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Administrators must delete the household instead of leaving.",
        )

    member = (
        db.query(HouseholdMember)
        .filter(
            HouseholdMember.household_id == household.id,
            HouseholdMember.user_id == current_user.id,
        )
        .first()
    )
    if not member:
        return {"status": "left", "household_id": household_id}

    db.delete(member)
    db.commit()
    return {"status": "left", "household_id": household_id, "member_id": member.id}


@router.get("/{household_id}/eligibility-hub")
def get_household_eligibility_hub(
    household_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Evaluate linked household members' independent profiles using the authoritative eligibility engine."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    _assert_household_access(household, current_user, db)

    active_members = [m for m in household.members if m.status == "active"]
    members_list = [
        {
            "id": str(m.id),
            "name": m.name,
            "relationship": m.relation,
            "age": m.age,
            "gender": m.gender,
            "individual_income": m.individual_income,
        }
        for m in active_members
    ]
    household_data = {
        "household_id": str(household.id),
        "household_size": len(active_members) or 1,
        "household_income": household.annual_income,
        "annual_income": household.annual_income,
        "state": household.state,
        "district": household.district,
        "area_type": household.area_type,
        "housing_type": household.housing_type,
        "has_ration_card": household.has_ration_card,
        "ration_card_category": household.ration_card_category,
    }

    saved_answers_rows = db.scalars(
        select(CitizenSchemeAnswer).where(CitizenSchemeAnswer.household_id == household.id)
    ).all()
    answers_by_member_scheme: dict[tuple[str, str], dict[str, str]] = {}
    for ans_row in saved_answers_rows:
        answers_by_member_scheme.setdefault((ans_row.household_member_id, ans_row.scheme_id), {})[
            ans_row.criterion_key
        ] = ans_row.answer_value

    schemes = db.scalars(select(Scheme).where(Scheme.is_active.is_(True))).all()
    all_scheme_configs: list[tuple[Scheme, list[dict], list[dict]]] = []
    meta_updated = False
    for scheme in schemes:
        published = db.scalar(
            select(SchemeRuleVersion)
            .where(SchemeRuleVersion.scheme_id == scheme.id, SchemeRuleVersion.status == "published")
            .order_by(SchemeRuleVersion.version_number.desc())
        )
        rules = list(published.rules_json or []) if published else list(scheme.rules_json or [])
        meta = dict(scheme.metadata_json) if isinstance(scheme.metadata_json, dict) else {}
        norm_criteria = meta.get("normalized_criteria")
        if not rules and (not isinstance(norm_criteria, list) or meta.get("extraction_version") != EXTRACTION_VERSION):
            cat_criteria = meta.get("eligibility_criteria") or []
            exclusions = meta.get("exclusions") or []
            juris_level = str(meta.get("jurisdiction_level") or ("CENTRAL" if scheme.jurisdiction == "central" else "TAMIL_NADU"))
            norm_criteria = extract_normalized_criteria(
                scheme.id, cat_criteria, exclusions=exclusions, jurisdiction_level=juris_level
            )
            if norm_criteria:
                meta["normalized_criteria"] = norm_criteria
                meta["extraction_version"] = EXTRACTION_VERSION
                scheme.metadata_json = meta
                meta_updated = True
        all_scheme_configs.append((scheme, rules, norm_criteria if isinstance(norm_criteria, list) else []))
    if meta_updated:
        db.commit()

    individual_priority_schemes: list[dict] = []
    eligible_members_by_scheme: dict[str, dict] = {}

    for m in active_members:
        profile_data: dict = {}
        doc_facts: dict = {}
        doc_conflicts: dict = {}
        fact_precisions: dict = {}
        profile_linked = bool(m.user_id)

        if m.user_id:
            prof = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == m.user_id))
            if prof:
                profile_data = {
                    col.name: getattr(prof, col.name)
                    for col in prof.__table__.columns
                    if col.name not in {"id", "user_id", "created_at", "updated_at", "aadhaar_last4"}
                    and getattr(prof, col.name) is not None
                }
                if "occupation_type" in profile_data and "occupation" not in profile_data:
                    profile_data["occupation"] = profile_data["occupation_type"]
                if "annual_income" in profile_data and "income" not in profile_data:
                    profile_data["income"] = profile_data["annual_income"]
            profile_data.setdefault("age", m.age)
            profile_data.setdefault("gender", m.gender)
            if m.social_category:
                profile_data.setdefault("social_category", m.social_category)
            if m.individual_income is not None:
                profile_data.setdefault("annual_income", m.individual_income)
                profile_data.setdefault("income", m.individual_income)
            profile_data.setdefault("state", household.state)
            profile_data.setdefault("district", household.district)
            profile_data.setdefault("area_type", household.area_type)
            profile_data.setdefault("relation", m.relation)
            doc_facts, doc_conflicts, fact_precisions = load_document_facts_and_conflicts(db, m.user_id)
        else:
            profile_data = {
                "age": m.age,
                "gender": m.gender,
                "social_category": m.social_category,
                "annual_income": m.individual_income,
                "income": m.individual_income,
                "state": household.state,
                "district": household.district,
                "area_type": household.area_type,
                "relation": m.relation,
            }

        for scheme, rules, norm_criteria in all_scheme_configs:
            member_answers = answers_by_member_scheme.get((m.id, scheme.id), {})
            evidence = (
                resolve_scheme_evidence(db, m.user_id, scheme)
                if m.user_id
                else {
                    "mandatory_evidence_satisfied": False,
                    "ready": False,
                    "verified_documents": [],
                    "missing_documents": [d.get("name_en", "Document") for d in (scheme.documents_json or [])],
                    "mandatory_unmet": [
                        d.get("name_en", "Document")
                        for d in (scheme.documents_json or [])
                        if str(d.get("requirement", "")).upper() == "MANDATORY"
                    ],
                }
            )
            if rules:
                res = evaluate_scheme(
                    rules,
                    profile_data=profile_data,
                    household_data=household_data,
                    answers=member_answers,
                    doc_facts=doc_facts,
                    doc_conflicts=doc_conflicts,
                    fact_precisions=fact_precisions,
                    mandatory_evidence_satisfied=evidence["mandatory_evidence_satisfied"],
                    missing_mandatory_evidence=evidence["mandatory_unmet"],
                    household_members=members_list,
                )
            else:
                meta = scheme.metadata_json if isinstance(scheme.metadata_json, dict) else {}
                cat_criteria = meta.get("eligibility_criteria") or []
                exclusions = meta.get("exclusions") or []
                juris_level = str(meta.get("jurisdiction_level") or ("CENTRAL" if scheme.jurisdiction == "central" else "TAMIL_NADU"))
                res = evaluate_catalogue_criteria(
                    cat_criteria,
                    exclusions=exclusions,
                    jurisdiction_level=juris_level,
                    profile_data=profile_data,
                    household_data=household_data,
                    doc_facts=doc_facts,
                    doc_conflicts=doc_conflicts,
                    household_members=members_list,
                    member_answers=member_answers,
                    normalized_criteria=norm_criteria,
                )
            outcome = res["overall_outcome"]
            c_results = res["criterion_results"]
            matched_conds = [c["label"] for c in c_results if c.get("evaluation_status") == "MATCHED"]
            failed_conds = [c["label"] for c in c_results if c.get("evaluation_status") == "NOT_MATCHED"]
            unverified_conds = [c["label"] for c in c_results if c.get("evaluation_status") == "UNVERIFIED"]
            conflict_conds = [c["label"] for c in c_results if c.get("evaluation_status") == "CONFLICTING"]
            missing_questions = [
                build_dynamic_question(
                    criterion_key=str(c.get("criterion_key") or c.get("field") or "criterion"),
                    label=str(c.get("label") or ""),
                    scheme_id=scheme.id,
                    scheme_title=scheme.title_en,
                    member_id=m.id,
                    member_name=m.name,
                    member_relation=m.relation,
                    mandatory=bool(c.get("mandatory", True)),
                )
                for c in c_results
                if c.get("evaluation_status") == "UNVERIFIED"
            ]

            if outcome in {OUTCOME_POTENTIALLY_ELIGIBLE, OUTCOME_CONDITIONAL}:
                entry = eligible_members_by_scheme.setdefault(
                    scheme.id,
                    {
                        "scheme_id": scheme.id,
                        "title_en": scheme.title_en,
                        "title_ta": scheme.title_ta,
                        "description_en": scheme.benefits_summary_en or scheme.description_en,
                        "eligible_members": [],
                        "eligible_member_ids": [],
                        "outcomes": [],
                        "is_household_scoped": _has_household_scope(rules)
                        or any(str(nc.get("beneficiary_scope")) == "HOUSEHOLD" for nc in norm_criteria),
                    },
                )
                entry["eligible_members"].append(m.name)
                entry["eligible_member_ids"].append(str(m.id))
                entry["outcomes"].append(outcome)

            individual_priority_schemes.append({
                "member_id": m.id,
                "member_name": m.name,
                "relation": m.relation,
                "profile_linked": profile_linked,
                "scheme_id": scheme.id,
                "title_en": scheme.title_en,
                "title_ta": scheme.title_ta,
                "overall_outcome": outcome,
                "matched_conditions": matched_conds,
                "failed_conditions": failed_conds,
                "unverified_conditions": unverified_conds,
                "conflicting_conditions": conflict_conds,
                "missing_questions": missing_questions,
                "required_documents": [d.get("name_en") or d.get("id") for d in (scheme.documents_json or [])],
                "document_status": {
                    "ready": bool(evidence.get("ready", False)),
                    "verified_documents": evidence.get("verified_documents", []),
                    "missing_documents": evidence.get("missing_documents", []),
                },
                "next_action": (
                    "Upload required documents to prepare application."
                    if outcome == OUTCOME_POTENTIALLY_ELIGIBLE and not evidence.get("ready", False)
                    else "Complete missing eligibility information."
                    if missing_questions
                    else "Resolve conflicting information."
                    if conflict_conds
                    else "Proceed to application guidance."
                ),
                "explanation": (
                    f"{m.name} ({m.relation}) satisfies all evaluated criteria."
                    if outcome == OUTCOME_POTENTIALLY_ELIGIBLE
                    else failed_conds[0] if failed_conds else (unverified_conds[0] if unverified_conds else "Review required.")
                ),
            })

    common_schemes = [
        {
            "scheme_id": v["scheme_id"],
            "title_en": v["title_en"],
            "title_ta": v["title_ta"],
            "description_en": v["description_en"],
            "common_type": "household_scoped" if v["is_household_scoped"] else "multiple_members",
            "eligible_member_names": list(dict.fromkeys(v["eligible_members"])),
            "eligible_member_ids": list(dict.fromkeys(v["eligible_member_ids"])),
            "eligible_member_count": len(set(v["eligible_member_ids"])),
            "total_active_members": len(active_members),
            "overall_outcome": (
                OUTCOME_POTENTIALLY_ELIGIBLE
                if OUTCOME_POTENTIALLY_ELIGIBLE in v["outcomes"]
                else OUTCOME_CONDITIONAL
            ),
        }
        for v in eligible_members_by_scheme.values()
        if v["is_household_scoped"] or len(set(v["eligible_members"])) >= 2
    ]

    outcome_rank = {
        OUTCOME_POTENTIALLY_ELIGIBLE: 0,
        OUTCOME_CONDITIONAL: 1,
        OUTCOME_INSUFFICIENT: 2,
        OUTCOME_CONFLICTING: 3,
        OUTCOME_NOT_ELIGIBLE: 4,
    }
    individual_priority_schemes.sort(key=lambda x: outcome_rank.get(x["overall_outcome"], 5))

    eligible_priority_count = sum(
        1 for x in individual_priority_schemes if x["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    )
    conditional_count = sum(
        1 for x in individual_priority_schemes if x["overall_outcome"] == OUTCOME_CONDITIONAL
    )
    insufficient_count = sum(
        1 for x in individual_priority_schemes if x["overall_outcome"] == OUTCOME_INSUFFICIENT
    )

    return {
        "household_id": household.id,
        "household_name": household.household_name,
        "member_count": len(active_members),
        "members": members_list,
        "total_schemes_evaluated": len(all_scheme_configs),
        "summary": {
            "common_count": len(common_schemes),
            "eligible_priority_count": eligible_priority_count,
            "conditional_count": conditional_count,
            "insufficient_count": insufficient_count,
        },
        "common_schemes": common_schemes,
        "individual_priority_schemes": individual_priority_schemes,
    }


@router.post("/{household_id}/members/{member_id}/answers")
def submit_member_scheme_answer(
    household_id: str,
    member_id: str,
    payload: MemberSchemeAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Persist or update a beneficiary-scoped dynamic eligibility answer with conflict detection."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    _assert_household_access(household, current_user, db)

    member = db.get(HouseholdMember, member_id)
    if not member or member.household_id != household.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household member not found.")

    if member.user_id is not None and member.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You cannot modify another linked member's personal eligibility answers.",
        )
    if member.user_id is None and household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can submit answers for an unlinked member.",
        )

    ok, norm_val_or_err = validate_answer_value(payload.criterion_key, payload.answer_value)
    if not ok:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=norm_val_or_err)

    conflict_detected = False
    if member.user_id:
        doc_facts, _, _ = load_document_facts_and_conflicts(db, member.user_id)
        if payload.criterion_key in doc_facts:
            doc_val = str(doc_facts[payload.criterion_key]).strip().lower()
            if norm_val_or_err != "unsure" and norm_val_or_err != doc_val:
                conflict_detected = True

    existing = db.scalar(
        select(CitizenSchemeAnswer).where(
            CitizenSchemeAnswer.household_member_id == member.id,
            CitizenSchemeAnswer.scheme_id == payload.scheme_id,
            CitizenSchemeAnswer.criterion_key == payload.criterion_key,
        )
    )
    if existing:
        existing.answer_value = norm_val_or_err
        existing.submitted_by_user_id = current_user.id
        existing.validation_status = "conflicting" if conflict_detected else "user_declared"
    else:
        db.add(
            CitizenSchemeAnswer(
                submitted_by_user_id=current_user.id,
                target_user_id=member.user_id,
                household_id=household.id,
                household_member_id=member.id,
                scheme_id=payload.scheme_id,
                criterion_key=payload.criterion_key,
                answer_value=norm_val_or_err,
                source="citizen_answer",
                validation_status="conflicting" if conflict_detected else "user_declared",
            )
        )
    db.commit()
    return {
        "status": "saved",
        "household_id": household.id,
        "member_id": member.id,
        "scheme_id": payload.scheme_id,
        "criterion_key": payload.criterion_key,
        "answer_value": norm_val_or_err,
        "conflict_detected": conflict_detected,
        "validation_status": "conflicting" if conflict_detected else "user_declared",
    }


@router.post("/join", response_model=JoinRequestResponse, status_code=status.HTTP_201_CREATED)
def request_join_household(
    payload: JoinHouseholdRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JoinRequestResponse:
    """Request to join an existing household via its invite code."""
    code = payload.invite_code.strip().upper()
    household = db.scalar(select(Household).where(Household.invite_code == code))
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Invalid household invite code.")

    if household.admin_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already the administrator of this household.",
        )

    existing_member = db.scalar(
        select(HouseholdMember).where(
            HouseholdMember.household_id == household.id,
            HouseholdMember.user_id == current_user.id,
        )
    )
    if existing_member:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You are already a member of this household.",
        )

    existing_pending = db.scalar(
        select(HouseholdJoinRequest).where(
            HouseholdJoinRequest.household_id == household.id,
            HouseholdJoinRequest.requester_user_id == current_user.id,
            HouseholdJoinRequest.status == "pending",
        )
    )
    if existing_pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A pending join request already exists for this household.",
        )

    req = HouseholdJoinRequest(
        household_id=household.id,
        requester_user_id=current_user.id,
        relation=payload.relation.strip() or "Member",
        status="pending",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return _join_request_to_response(db, req)


@router.get("/{household_id}/join-requests", response_model=list[JoinRequestResponse])
def list_household_join_requests(
    household_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[JoinRequestResponse]:
    """List pending join requests for a specific household (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can view join requests.",
        )
    reqs = db.scalars(
        select(HouseholdJoinRequest)
        .where(
            HouseholdJoinRequest.household_id == household.id,
            HouseholdJoinRequest.status == "pending",
        )
        .order_by(HouseholdJoinRequest.created_at.desc())
    ).all()
    return [_join_request_to_response(db, r) for r in reqs]


@router.post("/{household_id}/join-requests/{request_id}/decide", response_model=JoinRequestResponse)
def decide_join_request(
    household_id: str,
    request_id: str,
    payload: JoinRequestDecision,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> JoinRequestResponse:
    """Approve or reject a pending household join request (admin only)."""
    household = db.get(Household, household_id)
    if not household:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Household not found.")
    if household.admin_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the household administrator can decide join requests.",
        )

    req = db.get(HouseholdJoinRequest, request_id)
    if not req or req.household_id != household.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Join request not found.")
    if req.status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Join request already decided.")

    now = datetime.now(timezone.utc)
    upd = db.execute(
        update(HouseholdJoinRequest)
        .where(
            HouseholdJoinRequest.id == request_id,
            HouseholdJoinRequest.household_id == household.id,
            HouseholdJoinRequest.status == "pending",
        )
        .values(status=payload.decision, decided_at=now)
    )
    if upd.rowcount == 0:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Join request already decided.")

    if payload.decision == "approved":
        requester = db.get(User, req.requester_user_id)
        if not requester:
            db.rollback()
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Requester account not found.")

        prof = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == requester.id))
        existing_by_user = db.scalar(
            select(HouseholdMember).where(
                HouseholdMember.household_id == household.id,
                HouseholdMember.user_id == requester.id,
            )
        )
        if existing_by_user:
            existing_by_user.status = "active"
            existing_by_user.invitation_status = "accepted"
        else:
            norm_phone = _normalize_phone(requester.phone)
            existing_unlinked = (
                db.scalar(
                    select(HouseholdMember).where(
                        HouseholdMember.household_id == household.id,
                        HouseholdMember.user_id.is_(None),
                        HouseholdMember.phone == norm_phone,
                        HouseholdMember.invitation_status != "declined",
                    )
                )
                if norm_phone
                else None
            )
            if existing_unlinked:
                existing_unlinked.user_id = requester.id
                existing_unlinked.status = "active"
                existing_unlinked.invitation_status = "accepted"
                if prof and prof.full_name:
                    existing_unlinked.name = prof.full_name
                if prof and prof.age is not None:
                    existing_unlinked.age = prof.age
                if prof and prof.gender:
                    existing_unlinked.gender = prof.gender
                if prof and prof.social_category:
                    existing_unlinked.social_category = prof.social_category
                if prof and prof.annual_income is not None:
                    existing_unlinked.individual_income = prof.annual_income
            else:
                db.add(
                    HouseholdMember(
                        household_id=household.id,
                        user_id=requester.id,
                        name=(prof.full_name if prof and prof.full_name else requester.full_name),
                        name_ta="",
                        relation=req.relation,
                        age=(prof.age if prof and prof.age is not None else 18),
                        gender=(
                            prof.gender
                            if prof and prof.gender in {"Male", "Female", "Other"}
                            else "Other"
                        ),
                        phone=norm_phone or requester.phone,
                        aadhaar_last4=(prof.aadhaar_last4 if prof and prof.aadhaar_last4 else None),
                        social_category=(prof.social_category if prof else None),
                        individual_income=(prof.annual_income if prof else None),
                        status="active",
                        invitation_status="accepted",
                    )
                )

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Requester is already linked to this household.",
        )
    db.refresh(req)
    return _join_request_to_response(db, req)
