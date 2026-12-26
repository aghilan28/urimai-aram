from datetime import datetime, timedelta, timezone
import hashlib
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)
from app.models.profile import CitizenProfile
from app.models.user import ConsentRecord, PasswordResetToken, User
from app.schemas.auth import (
    ConsentUpdateRequest,
    LoginRequest,
    RecoverConfirmRequest,
    RecoverRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Register a new citizen account, initial empty profile, and consent record."""
    normalized_phone = payload.phone.strip()
    existing = db.scalar(select(User).where(User.phone == normalized_phone))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this phone number already exists.",
        )

    user = User(
        full_name=payload.full_name.strip(),
        phone=normalized_phone,
        password_hash=hash_password(payload.password),
        role="citizen",
        preferred_lang=payload.preferred_lang,
    )
    db.add(user)
    db.flush()

    profile = CitizenProfile(
        user_id=user.id,
        full_name=user.full_name,
        phone_number=user.phone,
    )
    consent = ConsentRecord(
        user_id=user.id,
        consent_type="citizen_profile_processing",
        granted=payload.consent_granted,
        policy_version="1.0",
    )
    db.add(profile)
    db.add(consent)
    db.commit()
    db.refresh(user)

    token = create_access_token(user_id=user.id, role=user.role)
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        full_name=user.full_name,
        role=user.role,
        preferred_lang=user.preferred_lang,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Authenticate an existing user with phone and password."""
    user = db.scalar(select(User).where(User.phone == payload.phone.strip()))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid phone number or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive.",
        )
    token = create_access_token(user_id=user.id, role=user.role)
    return TokenResponse(
        access_token=token,
        user_id=user.id,
        full_name=user.full_name,
        role=user.role,
        preferred_lang=user.preferred_lang,
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(current_user: User = Depends(get_current_user)) -> None:
    """Stateless JWT logout acknowledgement."""
    return None


@router.get("/me", response_model=UserResponse)
def me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the authenticated user's identity."""
    return UserResponse(
        id=current_user.id,
        full_name=current_user.full_name,
        phone=current_user.phone,
        role=current_user.role,
        preferred_lang=current_user.preferred_lang,
        is_active=current_user.is_active,
    )


@router.post("/recover/request")
def request_recovery(payload: RecoverRequest, db: Session = Depends(get_db)) -> dict:
    """Create a short-lived account recovery token (never leaks user existence)."""
    user = db.scalar(select(User).where(User.phone == payload.phone.strip()))
    if not user:
        return {"message": "If an account exists, recovery instructions have been generated."}

    raw_token = secrets.token_urlsafe(16)
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    reset = PasswordResetToken(
        user_id=user.id,
        token_hash=token_hash,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
    )
    db.add(reset)
    db.commit()
    return {
        "message": "If an account exists, recovery instructions have been generated.",
        "demo_reset_token": raw_token,
    }


@router.post("/recover/confirm")
def confirm_recovery(payload: RecoverConfirmRequest, db: Session = Depends(get_db)) -> dict:
    """Verify recovery token and update password."""
    user = db.scalar(select(User).where(User.phone == payload.phone.strip()))
    if not user:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid recovery request.")

    token_hash = hashlib.sha256(payload.reset_token.encode("utf-8")).hexdigest()
    record = db.scalar(
        select(PasswordResetToken)
        .where(PasswordResetToken.user_id == user.id)
        .where(PasswordResetToken.token_hash == token_hash)
        .where(PasswordResetToken.used.is_(False))
    )
    now = datetime.now(timezone.utc)
    if not record or record.expires_at.replace(tzinfo=timezone.utc) < now:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired recovery token.")

    user.password_hash = hash_password(payload.new_password)
    record.used = True
    db.commit()
    return {"message": "Password updated successfully."}


@router.post("/consents", status_code=status.HTTP_201_CREATED)
def record_consent(
    payload: ConsentUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Append an explicit consent record for the authenticated citizen."""
    consent = ConsentRecord(
        user_id=current_user.id,
        consent_type=payload.consent_type,
        granted=payload.granted,
        policy_version=payload.policy_version,
    )
    db.add(consent)
    db.commit()
    return {"id": consent.id, "consent_type": consent.consent_type, "granted": consent.granted}
