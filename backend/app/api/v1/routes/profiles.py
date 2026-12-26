from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.profile import CitizenProfile
from app.models.user import User
from app.schemas.profile import CitizenProfilePayload, CitizenProfileResponse

router = APIRouter(prefix="/profiles", tags=["profiles"])


def _to_response(profile: CitizenProfile) -> CitizenProfileResponse:
    return CitizenProfileResponse(
        id=profile.id,
        user_id=profile.user_id,
        full_name=profile.full_name,
        phone_number=profile.phone_number,
        gender=profile.gender,
        age=profile.age,
        dob=profile.dob,
        marital_status=profile.marital_status,
        id_doc_type=profile.id_doc_type,
        aadhaar_last4=profile.aadhaar_last4,
        is_step1_unknown=profile.is_step1_unknown,
        education_level=profile.education_level,
        occupation_type=profile.occupation_type,
        is_student_enrolled=profile.is_student_enrolled,
        is_step2_unknown=profile.is_step2_unknown,
        annual_income=profile.annual_income,
        income_certificate_available=profile.income_certificate_available,
        bpl_status=profile.bpl_status,
        land_holding_acres=profile.land_holding_acres,
        is_step3_unknown=profile.is_step3_unknown,
        housing_type=profile.housing_type,
        roof_type=profile.roof_type,
        electricity_connection=profile.electricity_connection,
        cooking_gas_lpg=profile.cooking_gas_lpg,
        is_step4_unknown=profile.is_step4_unknown,
        social_category=profile.social_category,
        differently_abled=profile.differently_abled,
        disability_percentage=profile.disability_percentage,
        bank_account_linked=profile.bank_account_linked,
        is_step5_unknown=profile.is_step5_unknown,
        completion_percentage=profile.compute_completion_percentage(),
    )


@router.get("/me", response_model=CitizenProfileResponse)
def get_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CitizenProfileResponse:
    """Get or initialize the authenticated citizen's 5-step profile."""
    profile = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == current_user.id))
    if not profile:
        profile = CitizenProfile(
            user_id=current_user.id,
            full_name=current_user.full_name,
            phone_number=current_user.phone,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return _to_response(profile)


@router.put("/me", response_model=CitizenProfileResponse)
def update_my_profile(
    payload: CitizenProfilePayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CitizenProfileResponse:
    """Persist updates to the authenticated citizen's 5-step profile."""
    profile = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == current_user.id))
    if not profile:
        profile = CitizenProfile(user_id=current_user.id)
        db.add(profile)

    for field, value in payload.model_dump().items():
        setattr(profile, field, value)

    db.commit()
    db.refresh(profile)
    return _to_response(profile)


@router.post("/me/complete", response_model=CitizenProfileResponse)
def complete_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CitizenProfileResponse:
    """Enforce mandatory 5-step profile completion on the server."""
    profile = db.scalar(select(CitizenProfile).where(CitizenProfile.user_id == current_user.id))
    if not profile:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Profile not found.")

    missing: list[str] = []
    if not (profile.full_name or "").strip():
        missing.append("full_name")
    if not (profile.phone_number or "").strip():
        missing.append("phone_number")
    if not profile.is_step1_unknown:
        if not profile.gender:
            missing.append("gender")
        if not profile.age and not profile.dob:
            missing.append("age_or_dob")
        if not profile.marital_status:
            missing.append("marital_status")
    if not profile.is_step2_unknown:
        if not profile.education_level:
            missing.append("education_level")
        if not profile.occupation_type:
            missing.append("occupation_type")
    if not profile.is_step3_unknown:
        if profile.annual_income is None:
            missing.append("annual_income")
    if not profile.is_step4_unknown:
        if not profile.housing_type:
            missing.append("housing_type")
        if not profile.roof_type:
            missing.append("roof_type")
    if not profile.is_step5_unknown:
        if not profile.social_category:
            missing.append("social_category")

    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Profile incomplete. Missing mandatory fields: {', '.join(missing)}",
        )
    return _to_response(profile)
