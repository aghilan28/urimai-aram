from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.scheme import SavedScheme, Scheme, SchemeRuleVersion, SchemeSource
from app.models.user import User
from app.schemas.scheme import (
    RuleVersionCreateRequest,
    RuleVersionResponse,
    RuleVersionTransitionRequest,
    SavedSchemeResponse,
    SchemeCreateRequest,
    SchemeDetailResponse,
    SchemeListResponse,
    SchemeSourceCreateRequest,
    SchemeSourceResponse,
    SchemeSummaryResponse,
    SchemeUpdateRequest,
)

router = APIRouter(prefix="/schemes", tags=["schemes"])


def _require_admin_or_reviewer(user: User = Depends(get_current_user)) -> User:
    if user.role not in {"admin", "reviewer"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin or reviewer role required",
        )
    return user


@router.get("", response_model=SchemeListResponse)
def list_schemes(
    q: str | None = Query(default=None, max_length=200),
    category: str | None = Query(default=None, max_length=80),
    jurisdiction: str | None = Query(default=None, max_length=40),
    verification_status: str | None = Query(default=None, max_length=32),
    limit: int = Query(default=50, ge=1, le=250),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> SchemeListResponse:
    stmt = select(Scheme).where(Scheme.is_active.is_(True))

    if category:
        stmt = stmt.where(Scheme.category == category)
    if jurisdiction:
        stmt = stmt.where(Scheme.jurisdiction == jurisdiction)
    if verification_status:
        stmt = stmt.where(Scheme.verification_status == verification_status)
    if q:
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Scheme.title_en.ilike(pattern),
                Scheme.title_ta.ilike(pattern),
                Scheme.department_en.ilike(pattern),
                Scheme.description_en.ilike(pattern),
                Scheme.description_ta.ilike(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    rows = db.scalars(stmt.order_by(Scheme.title_en.asc()).offset(offset).limit(limit)).all()
    return SchemeListResponse(
        total=total,
        limit=limit,
        offset=offset,
        items=[SchemeSummaryResponse.model_validate(r) for r in rows],
    )


@router.get("/saved", response_model=list[SchemeSummaryResponse])
def list_saved_schemes(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[SchemeSummaryResponse]:
    rows = db.scalars(
        select(Scheme)
        .join(SavedScheme, SavedScheme.scheme_id == Scheme.id)
        .where(SavedScheme.user_id == user.id)
        .order_by(SavedScheme.created_at.desc())
    ).all()
    return [SchemeSummaryResponse.model_validate(r) for r in rows]


@router.post("/{scheme_id}/save", response_model=SavedSchemeResponse)
def save_scheme(
    scheme_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedSchemeResponse:
    scheme = db.get(Scheme, scheme_id)
    if not scheme:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    existing = db.scalar(
        select(SavedScheme).where(SavedScheme.user_id == user.id, SavedScheme.scheme_id == scheme_id)
    )
    if not existing:
        db.add(SavedScheme(user_id=user.id, scheme_id=scheme_id))
        db.commit()
    return SavedSchemeResponse(scheme_id=scheme_id, saved=True)


@router.delete("/{scheme_id}/save", response_model=SavedSchemeResponse)
def unsave_scheme(
    scheme_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SavedSchemeResponse:
    existing = db.scalar(
        select(SavedScheme).where(SavedScheme.user_id == user.id, SavedScheme.scheme_id == scheme_id)
    )
    if existing:
        db.delete(existing)
        db.commit()
    return SavedSchemeResponse(scheme_id=scheme_id, saved=False)


@router.get("/{scheme_id}", response_model=SchemeDetailResponse)
def get_scheme_detail(
    scheme_id: str,
    db: Session = Depends(get_db),
) -> SchemeDetailResponse:
    scheme = db.get(Scheme, scheme_id)
    if not scheme or not scheme.is_active:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    return SchemeDetailResponse.model_validate(scheme)


@router.post("/admin", response_model=SchemeDetailResponse, status_code=status.HTTP_201_CREATED)
def create_scheme(
    payload: SchemeCreateRequest,
    _: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> SchemeDetailResponse:
    if db.get(Scheme, payload.id):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Scheme ID already exists")
    scheme = Scheme(**payload.model_dump())
    db.add(scheme)
    db.commit()
    db.refresh(scheme)
    return SchemeDetailResponse.model_validate(scheme)


@router.post("/admin/{scheme_id}/rule-versions", response_model=RuleVersionResponse, status_code=status.HTTP_201_CREATED)
def create_rule_version(
    scheme_id: str,
    payload: RuleVersionCreateRequest,
    user: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> RuleVersionResponse:
    if not db.get(Scheme, scheme_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    max_ver = db.scalar(
        select(func.max(SchemeRuleVersion.version_number)).where(SchemeRuleVersion.scheme_id == scheme_id)
    ) or 0
    rv = SchemeRuleVersion(
        scheme_id=scheme_id,
        version_number=max_ver + 1,
        rules_json=payload.rules_json,
        status="draft",
        created_by=user.id,
        change_summary=payload.change_summary,
    )
    db.add(rv)
    db.commit()
    db.refresh(rv)
    return RuleVersionResponse.model_validate(rv)


@router.get("/admin/{scheme_id}/rule-versions", response_model=list[RuleVersionResponse])
def list_rule_versions(
    scheme_id: str,
    _: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> list[RuleVersionResponse]:
    rows = db.scalars(
        select(SchemeRuleVersion)
        .where(SchemeRuleVersion.scheme_id == scheme_id)
        .order_by(SchemeRuleVersion.version_number.desc())
    ).all()
    return [RuleVersionResponse.model_validate(r) for r in rows]


@router.post("/admin/{scheme_id}/rule-versions/{version_id}/transition", response_model=RuleVersionResponse)
def transition_rule_version(
    scheme_id: str,
    version_id: UUID,
    payload: RuleVersionTransitionRequest,
    user: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> RuleVersionResponse:
    rv = db.get(SchemeRuleVersion, version_id)
    if not rv or rv.scheme_id != scheme_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule version not found")

    if payload.target_status in {"independent_approval", "published"}:
        if rv.created_by == user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Independent approval required: creator cannot approve their own rule version",
            )
        rv.approved_by = user.id

    rv.status = payload.target_status
    if payload.target_status == "published":
        rv.published_at = datetime.now(timezone.utc)
        scheme = db.get(Scheme, scheme_id)
        if scheme:
            scheme.rules_json = rv.rules_json
            scheme.verification_status = "verified"

    db.commit()
    db.refresh(rv)
    return RuleVersionResponse.model_validate(rv)


@router.post("/admin/{scheme_id}/sources", response_model=SchemeSourceResponse, status_code=status.HTTP_201_CREATED)
def add_scheme_source(
    scheme_id: str,
    payload: SchemeSourceCreateRequest,
    _: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> SchemeSourceResponse:
    if not db.get(Scheme, scheme_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    src = SchemeSource(scheme_id=scheme_id, **payload.model_dump())
    db.add(src)
    db.commit()
    db.refresh(src)
    return SchemeSourceResponse.model_validate(src)


@router.get("/{scheme_id}/sources", response_model=list[SchemeSourceResponse])
def list_scheme_sources(
    scheme_id: str,
    db: Session = Depends(get_db),
) -> list[SchemeSourceResponse]:
    rows = db.scalars(
        select(SchemeSource)
        .where(SchemeSource.scheme_id == scheme_id)
        .order_by(SchemeSource.created_at.desc())
    ).all()
    return [SchemeSourceResponse.model_validate(r) for r in rows]


@router.patch("/admin/{scheme_id}", response_model=SchemeDetailResponse)
def update_scheme(
    scheme_id: str,
    payload: SchemeUpdateRequest,
    _: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> SchemeDetailResponse:
    scheme = db.get(Scheme, scheme_id)
    if not scheme:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(scheme, key, value)
    db.commit()
    db.refresh(scheme)
    return SchemeDetailResponse.model_validate(scheme)


@router.post("/admin/{scheme_id}/rule-versions", response_model=RuleVersionResponse, status_code=status.HTTP_201_CREATED)
def create_rule_version(
    scheme_id: str,
    payload: RuleVersionCreateRequest,
    user: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> RuleVersionResponse:
    if not db.get(Scheme, scheme_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    max_ver = db.scalar(
        select(func.max(SchemeRuleVersion.version_number)).where(SchemeRuleVersion.scheme_id == scheme_id)
    ) or 0
    rv = SchemeRuleVersion(
        scheme_id=scheme_id,
        version_number=max_ver + 1,
        rules_json=payload.rules_json,
        status="draft",
        created_by=user.id,
        change_summary=payload.change_summary,
    )
    db.add(rv)
    db.commit()
    db.refresh(rv)
    return RuleVersionResponse.model_validate(rv)


@router.get("/admin/{scheme_id}/rule-versions", response_model=list[RuleVersionResponse])
def list_rule_versions(
    scheme_id: str,
    _: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> list[RuleVersionResponse]:
    rows = db.scalars(
        select(SchemeRuleVersion)
        .where(SchemeRuleVersion.scheme_id == scheme_id)
        .order_by(SchemeRuleVersion.version_number.desc())
    ).all()
    return [RuleVersionResponse.model_validate(r) for r in rows]


@router.post("/admin/{scheme_id}/rule-versions/{version_id}/transition", response_model=RuleVersionResponse)
def transition_rule_version(
    scheme_id: str,
    version_id: UUID,
    payload: RuleVersionTransitionRequest,
    user: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> RuleVersionResponse:
    rv = db.get(SchemeRuleVersion, version_id)
    if not rv or rv.scheme_id != scheme_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Rule version not found")

    if payload.target_status in {"independent_approval", "published"}:
        if rv.created_by == user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Independent approval required: creator cannot approve their own rule version",
            )
        rv.approved_by = user.id

    rv.status = payload.target_status
    if payload.target_status == "published":
        rv.published_at = datetime.now(timezone.utc)
        scheme = db.get(Scheme, scheme_id)
        if scheme:
            scheme.rules_json = rv.rules_json
            scheme.verification_status = "verified"

    db.commit()
    db.refresh(rv)
    return RuleVersionResponse.model_validate(rv)


@router.post("/admin/{scheme_id}/sources", response_model=SchemeSourceResponse, status_code=status.HTTP_201_CREATED)
def add_scheme_source(
    scheme_id: str,
    payload: SchemeSourceCreateRequest,
    _: User = Depends(_require_admin_or_reviewer),
    db: Session = Depends(get_db),
) -> SchemeSourceResponse:
    if not db.get(Scheme, scheme_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Scheme not found")
    src = SchemeSource(scheme_id=scheme_id, **payload.model_dump())
    db.add(src)
    db.commit()
    db.refresh(src)
    return SchemeSourceResponse.model_validate(src)


@router.get("/{scheme_id}/sources", response_model=list[SchemeSourceResponse])
def list_scheme_sources(
    scheme_id: str,
    db: Session = Depends(get_db),
) -> list[SchemeSourceResponse]:
    rows = db.scalars(
        select(SchemeSource)
        .where(SchemeSource.scheme_id == scheme_id)
        .order_by(SchemeSource.created_at.desc())
    ).all()
    return [SchemeSourceResponse.model_validate(r) for r in rows]
