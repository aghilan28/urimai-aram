from fastapi.testclient import TestClient

from app.core.database import Base, SessionLocal, engine, get_db
from app.main import app
from app.models.user import User

Base.metadata.create_all(bind=engine)
client = TestClient(app)


def _register_and_login(phone: str, name: str) -> str:
    client.post(
        "/api/v1/auth/register",
        json={"phone": phone, "password": "Password123!", "full_name": name},
    )
    res = client.post("/api/v1/auth/login", json={"phone": phone, "password": "Password123!"})
    assert res.status_code == 200
    return res.json()["access_token"]


def test_public_scheme_list_and_citizen_cannot_admin_create() -> None:
    res = client.get("/api/v1/schemes")
    assert res.status_code == 200
    assert "items" in res.json()

    token = _register_and_login("+919876500011", "Citizen User")
    forbidden = client.post(
        "/api/v1/schemes/admin",
        headers={"Authorization": f"Bearer {token}"},
        json={"id": "test-scheme-1", "title_en": "Test Scheme"},
    )
    assert forbidden.status_code == 403


def test_rule_versioning_maker_checker_and_sources() -> None:
    maker_token = _register_and_login("+919876500021", "Maker Admin")
    checker_token = _register_and_login("+919876500022", "Checker Reviewer")

    maker_me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {maker_token}"}).json()
    checker_me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {checker_token}"}).json()

    db_gen = app.dependency_overrides[get_db]() if get_db in app.dependency_overrides else None
    db = next(db_gen) if db_gen is not None else SessionLocal()
    try:
        for uid, role in [(maker_me["id"], "admin"), (checker_me["id"], "reviewer")]:
            u = db.get(User, uid)
            assert u is not None
            u.role = role
        db.commit()
    finally:
        db.close()

    created = client.post(
        "/api/v1/schemes/admin",
        headers={"Authorization": f"Bearer {maker_token}"},
        json={"id": "gov-test-scheme", "title_en": "Governance Test Scheme"},
    )
    assert created.status_code == 201

    v1 = client.post(
        "/api/v1/schemes/admin/gov-test-scheme/rule-versions",
        headers={"Authorization": f"Bearer {maker_token}"},
        json={"rules_json": [{"field": "age", "min": 18}], "change_summary": "Initial rule"},
    )
    assert v1.status_code == 201
    v1_id = v1.json()["id"]
    assert v1.json()["version_number"] == 1

    # Maker cannot self-approve
    self_approve = client.post(
        f"/api/v1/schemes/admin/gov-test-scheme/rule-versions/{v1_id}/transition",
        headers={"Authorization": f"Bearer {maker_token}"},
        json={"target_status": "published"},
    )
    assert self_approve.status_code == 403

    # Independent checker approves & publishes
    approved = client.post(
        f"/api/v1/schemes/admin/gov-test-scheme/rule-versions/{v1_id}/transition",
        headers={"Authorization": f"Bearer {checker_token}"},
        json={"target_status": "published"},
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "published"

    # Creating v2 preserves v1
    v2 = client.post(
        "/api/v1/schemes/admin/gov-test-scheme/rule-versions",
        headers={"Authorization": f"Bearer {maker_token}"},
        json={"rules_json": [{"field": "age", "min": 21}], "change_summary": "Updated age"},
    )
    assert v2.status_code == 201
    assert v2.json()["version_number"] == 2

    versions = client.get(
        "/api/v1/schemes/admin/gov-test-scheme/rule-versions",
        headers={"Authorization": f"Bearer {maker_token}"},
    )
    assert len(versions.json()) == 2

    # Source provenance
    src = client.post(
        "/api/v1/schemes/admin/gov-test-scheme/sources",
        headers={"Authorization": f"Bearer {maker_token}"},
        json={
            "title": "G.O. Ms. No. 123",
            "source_url": "https://www.tn.gov.in/go/123",
            "source_type": "government_order",
        },
    )
    assert src.status_code == 201
    sources = client.get("/api/v1/schemes/gov-test-scheme/sources")
    assert sources.status_code == 200
    assert len(sources.json()) == 1
