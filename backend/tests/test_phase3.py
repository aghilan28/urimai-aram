import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

os.environ.setdefault("DATABASE_URL", "sqlite://")

from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models.scheme import Scheme  # noqa: E402

engine = create_engine(
    "sqlite://",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def reset_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


client = TestClient(app)


def _register_and_token(full_name: str, phone: str, password: str = "StrongPass123!") -> str:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "phone": phone,
            "password": password,
            "preferred_lang": "ta",
            "consent_granted": True,
        },
    )
    assert res.status_code == 201, res.text
    return res.json()["access_token"]


def test_health_and_unauthenticated_rejection():
    assert client.get("/api/v1/health").status_code == 200
    assert client.get("/api/v1/profiles/me").status_code == 401
    assert client.get("/api/v1/households").status_code == 401


def test_register_login_and_recovery_flow():
    token = _register_and_token("Kalaivani S", "9876543210")
    dup = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Dup", "phone": "9876543210", "password": "StrongPass123!"},
    )
    assert dup.status_code == 409

    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["phone"] == "9876543210"

    bad_login = client.post("/api/v1/auth/login", json={"phone": "9876543210", "password": "wrong"})
    assert bad_login.status_code == 401

    rec = client.post("/api/v1/auth/recover/request", json={"phone": "9876543210"})
    assert rec.status_code == 200
    reset_token = rec.json()["demo_reset_token"]

    confirm = client.post(
        "/api/v1/auth/recover/confirm",
        json={"phone": "9876543210", "reset_token": reset_token, "new_password": "NewStrongPass456!"},
    )
    assert confirm.status_code == 200

    new_login = client.post(
        "/api/v1/auth/login", json={"phone": "9876543210", "password": "NewStrongPass456!"}
    )
    assert new_login.status_code == 200


def test_profile_persistence_and_completeness():
    token = _register_and_token("Muthu K", "9123456780")
    headers = {"Authorization": f"Bearer {token}"}

    initial = client.get("/api/v1/profiles/me", headers=headers)
    assert initial.status_code == 200
    assert initial.json()["completion_percentage"] == 0

    updated = client.put(
        "/api/v1/profiles/me",
        headers=headers,
        json={
            "full_name": "Muthu K",
            "gender": "Male",
            "age": 35,
            "education_level": "secondary",
            "occupation_type": "farmer",
            "annual_income": 90000,
            "housing_type": "own",
            "roof_type": "pucca",
            "social_category": "bc",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["completion_percentage"] == 100


def test_household_creation_join_approval_and_isolation():
    admin_token = _register_and_token("Selvi R", "9000000001")
    member_token = _register_and_token("Arun R", "9000000002")
    outsider_token = _register_and_token("Outsider", "9000000003")

    create_res = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "household_name": "Selvi Family",
            "head_name": "Selvi R",
            "district": "Madurai",
            "annual_income": 95000,
        },
    )
    assert create_res.status_code == 201
    hh = create_res.json()
    hh_id = hh["id"]
    invite_code = hh["invite_code"]

    # Outsider cannot read household
    assert (
        client.get(f"/api/v1/households/{hh_id}", headers={"Authorization": f"Bearer {outsider_token}"}).status_code
        == 403
    )

    # Member requests to join
    join_res = client.post(
        "/api/v1/households/join",
        headers={"Authorization": f"Bearer {member_token}"},
        json={"invite_code": invite_code, "relation": "Son"},
    )
    assert join_res.status_code == 201
    req_id = join_res.json()["id"]

    # Non-admin cannot approve
    assert (
        client.post(
            f"/api/v1/households/{hh_id}/join-requests/{req_id}/decide",
            headers={"Authorization": f"Bearer {outsider_token}"},
            json={"decision": "approved"},
        ).status_code
        == 403
    )

    # Admin approves
    approve_res = client.post(
        f"/api/v1/households/{hh_id}/join-requests/{req_id}/decide",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"decision": "approved"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "approved"

    # Approved member can now read household
    member_read = client.get(
        f"/api/v1/households/{hh_id}", headers={"Authorization": f"Bearer {member_token}"}
    )
    assert member_read.status_code == 200
    assert len(member_read.json()["members"]) == 2


def test_phone_and_aadhaar_last4_dual_factor_invitations_and_hub():
    admin_token = _register_and_token("Parent Head", "9000000011")
    daughter_token = _register_and_token("Daughter User", "9000000012")
    wrong_phone_token = _register_and_token("Wrong Phone", "9000000013")

    # Set profiles with aadhaar_last4 (independent profiles)
    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"full_name": "Parent Head", "age": 42, "gender": "Male", "occupation_type": "salaried_private", "aadhaar_last4": "1111"},
    )
    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {daughter_token}"},
        json={"full_name": "Daughter User", "age": 19, "gender": "Female", "occupation_type": "student", "is_student_enrolled": True, "aadhaar_last4": "4321"},
    )
    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {wrong_phone_token}"},
        json={"full_name": "Wrong Phone", "age": 19, "gender": "Female", "aadhaar_last4": "4321"},
    )

    hh_res = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"household_name": "Dual Factor Home", "head_name": "Parent Head", "district": "Chennai", "annual_income": 120000},
    )
    assert hh_res.status_code == 201
    hh_id = hh_res.json()["id"]

    # Add daughter with phone + aadhaar_last4
    add_res = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "name": "Daughter User",
            "relation": "Daughter",
            "age": 19,
            "gender": "Female",
            "phone": "9000000012",
            "aadhaar_last4": "4321",
            "social_category": "sc",
        },
    )
    assert add_res.status_code == 201
    add_body = add_res.json()
    assert add_body["invitation_status"] == "pending"
    assert "aadhaar_last4" not in add_body
    member_id = add_body["id"]

    # Duplicate phone in same household -> 409 Conflict
    dup_res = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"name": "Daughter Again", "relation": "Daughter", "age": 19, "gender": "Female", "phone": "+919000000012", "aadhaar_last4": "4321"},
    )
    assert dup_res.status_code == 409

    # Wrong phone with matching Aadhaar last4 -> no invitations, 403 on respond
    assert client.get("/api/v1/households/invitations", headers={"Authorization": f"Bearer {wrong_phone_token}"}).json() == []
    assert (
        client.post(
            f"/api/v1/households/invitations/{member_id}/respond",
            headers={"Authorization": f"Bearer {wrong_phone_token}"},
            json={"decision": "accept"},
        ).status_code
        == 403
    )

    # Correct phone + matching Aadhaar last4 -> discovers invitation and accepts
    invs = client.get("/api/v1/households/invitations", headers={"Authorization": f"Bearer {daughter_token}"}).json()
    assert len(invs) == 1
    assert invs[0]["household_name"] == "Dual Factor Home"
    assert "aadhaar_last4" not in invs[0]

    acc = client.post(
        f"/api/v1/households/invitations/{member_id}/respond",
        headers={"Authorization": f"Bearer {daughter_token}"},
        json={"decision": "accept"},
    )
    assert acc.status_code == 200
    assert acc.json()["status"] == "accepted"

    # Both users see household; daughter profile remains independent
    daughter_hhs = client.get("/api/v1/households", headers={"Authorization": f"Bearer {daughter_token}"}).json()
    assert len(daughter_hhs) == 1
    assert daughter_hhs[0]["id"] == hh_id
    daughter_prof = client.get("/api/v1/profiles/me", headers={"Authorization": f"Bearer {daughter_token}"}).json()
    assert daughter_prof["occupation_type"] == "student"

    # Seed 1 natural-language catalogue scheme (student) + 1 household-scoped scheme in isolated test DB
    with TestingSessionLocal() as db:
        db.add(
            Scheme(
                id="cat-student-test",
                title_en="Student Scholarship (Catalogue)",
                title_ta="மாணவர் உதவித்தொகை",
                department_en="Education",
                department_ta="கல்வி",
                jurisdiction="tamil_nadu",
                category="education",
                is_active=True,
                rules_json=[],
                documents_json=[{"name_en": "Bonafide Certificate", "requirement": "MANDATORY"}],
                metadata_json={
                    "jurisdiction_level": "TAMIL_NADU",
                    "eligibility_criteria": [
                        {"criterion": "Student", "requirement_en": "Applicant must be an enrolled student.", "mandatory": True},
                        {"criterion": "Income", "requirement_en": "Annual family income must not exceed Rs. 2,00,000.", "mandatory": True},
                    ],
                    "exclusions": [],
                },
            )
        )
        db.add(
            Scheme(
                id="hh-common-test",
                title_en="Household Ration Support",
                title_ta="குடும்ப உதவி",
                department_en="Civil Supplies",
                department_ta="உணவு",
                jurisdiction="tamil_nadu",
                category="social",
                is_active=True,
                rules_json=[{"field": "district", "operator": "EQ", "expected_value": "Chennai", "scope": "HOUSEHOLD", "mandatory": True}],
                documents_json=[{"name_en": "Ration Card", "accepted_types": ["ration_card"], "mandatory": False}],
                metadata_json={"jurisdiction_level": "TAMIL_NADU"},
            )
        )
        db.commit()

    # Household eligibility hub returns structured common + individual priority lists across ALL schemes
    hub = client.get(f"/api/v1/households/{hh_id}/eligibility-hub", headers={"Authorization": f"Bearer {daughter_token}"})
    assert hub.status_code == 200
    hub_data = hub.json()
    assert hub_data["member_count"] == 2
    assert hub_data["total_schemes_evaluated"] == 2
    assert any(c["scheme_id"] == "hh-common-test" for c in hub_data["common_schemes"])
    daughter_student = next(
        x for x in hub_data["individual_priority_schemes"]
        if x["member_name"] == "Daughter User" and x["scheme_id"] == "cat-student-test"
    )
    assert daughter_student["overall_outcome"] == "POTENTIALLY_ELIGIBLE"
    parent_student = next(
        x for x in hub_data["individual_priority_schemes"]
        if x["member_name"] == "Parent Head" and x["scheme_id"] == "cat-student-test"
    )
    assert parent_student["overall_outcome"] == "NOT_ELIGIBLE_KNOWN_RULES"

    # Non-admin linked member cannot add members (403)
    non_admin_add = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {daughter_token}"},
        json={"name": "Another", "relation": "Brother", "age": 16, "gender": "Male"},
    )
    assert non_admin_add.status_code == 403


def test_wrong_aadhaar_decline_and_new_user_after_invite():
    admin_token = _register_and_token("Head User", "9000000021")
    wrong_aadhaar_token = _register_and_token("Wrong Aadhaar", "9000000022")

    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {wrong_aadhaar_token}"},
        json={"full_name": "Wrong Aadhaar", "aadhaar_last4": "9999"},
    )

    hh_id = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"household_name": "Invite Test Home", "head_name": "Head User", "district": "Chennai"},
    ).json()["id"]

    # Add member with phone 9000000022 & aadhaar_last4 5678
    m1 = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"name": "Wrong Aadhaar", "relation": "Brother", "age": 25, "gender": "Male", "phone": "9000000022", "aadhaar_last4": "5678"},
    ).json()

    # Matching phone + wrong Aadhaar last4 -> 0 invitations, 403 on respond
    assert client.get("/api/v1/households/invitations", headers={"Authorization": f"Bearer {wrong_aadhaar_token}"}).json() == []
    assert (
        client.post(
            f"/api/v1/households/invitations/{m1['id']}/respond",
            headers={"Authorization": f"Bearer {wrong_aadhaar_token}"},
            json={"decision": "accept"},
        ).status_code
        == 403
    )

    # Admin invites a not-yet-registered user (9000000023, aadhaar 2468)
    m2 = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"name": "Future User", "relation": "Father", "age": 67, "gender": "Male", "phone": "9000000023", "aadhaar_last4": "2468"},
    ).json()

    # New user registers later and sets aadhaar_last4
    future_token = _register_and_token("Future User", "9000000023")
    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {future_token}"},
        json={"full_name": "Future User", "age": 67, "gender": "Male", "aadhaar_last4": "2468"},
    )
    invs = client.get("/api/v1/households/invitations", headers={"Authorization": f"Bearer {future_token}"}).json()
    assert len(invs) == 1

    # Decline invitation -> no longer pending, re-responding returns 409
    dec = client.post(
        f"/api/v1/households/invitations/{m2['id']}/respond",
        headers={"Authorization": f"Bearer {future_token}"},
        json={"decision": "decline"},
    )
    assert dec.status_code == 200
    assert dec.json()["status"] == "declined"
    assert client.get("/api/v1/households/invitations", headers={"Authorization": f"Bearer {future_token}"}).json() == []
    assert (
        client.post(
            f"/api/v1/households/invitations/{m2['id']}/respond",
            headers={"Authorization": f"Bearer {future_token}"},
            json={"decision": "accept"},
        ).status_code
        == 409
    )


def test_dynamic_criteria_extraction_questions_answers_and_conflict():
    admin_token = _register_and_token("Dynamic Head", "9000000031")
    student_token = _register_and_token("Dynamic Student", "9000000032")

    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"full_name": "Dynamic Head", "age": 48, "gender": "Male", "aadhaar_last4": "1111", "annual_income": 90000},
    )
    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {student_token}"},
        json={
            "full_name": "Dynamic Student",
            "age": 19,
            "gender": "Female",
            "occupation_type": "student",
            "annual_income": 90000,
            "aadhaar_last4": "2222",
        },
    )

    hh_id = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"household_name": "Dynamic Hub Home", "head_name": "Dynamic Head", "district": "Chennai"},
    ).json()["id"]

    m_res = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "name": "Dynamic Student",
            "relation": "Daughter",
            "age": 19,
            "gender": "Female",
            "phone": "9000000032",
            "aadhaar_last4": "2222",
        },
    )
    assert m_res.status_code == 201
    member_id = m_res.json()["id"]

    acc = client.post(
        f"/api/v1/households/invitations/{member_id}/respond",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"decision": "accept"},
    )
    assert acc.status_code == 200

    with TestingSessionLocal() as db:
        db.add(
            Scheme(
                id="dyn-student-inst-test",
                title_en="Government School Student Grant",
                title_ta="அரசு பள்ளி மாணவர் உதவி",
                department_en="School Education",
                department_ta="பள்ளிக்கல்வி",
                jurisdiction="tamil_nadu",
                category="education",
                is_active=True,
                rules_json=[],
                documents_json=[{"name_en": "Bonafide Certificate", "requirement": "MANDATORY"}],
                metadata_json={
                    "jurisdiction_level": "TAMIL_NADU",
                    "eligibility_criteria": [
                        {"criterion": "Student", "requirement_en": "Applicant must be an enrolled student.", "mandatory": True},
                        {
                            "criterion": "Institution",
                            "requirement_en": "Must be enrolled in a Government school or Government-aided institution.",
                            "mandatory": True,
                        },
                    ],
                    "exclusions": ["Not already receiving another similar scholarship"],
                },
            )
        )
        db.commit()

    hub1 = client.get(
        f"/api/v1/households/{hh_id}/eligibility-hub",
        headers={"Authorization": f"Bearer {student_token}"},
    )
    assert hub1.status_code == 200
    hub1_data = hub1.json()
    dyn_entry = next(
        s
        for s in hub1_data["individual_priority_schemes"]
        if s["member_id"] == member_id and s["scheme_id"] == "dyn-student-inst-test"
    )
    assert dyn_entry["overall_outcome"] == "INSUFFICIENT_INFORMATION"
    q_keys = {q["criterion_key"] for q in dyn_entry["missing_questions"]}
    assert "institution_type" in q_keys
    assert "previous_benefit_receipt" in q_keys

    # Linked member cannot have answers submitted by another household member (403)
    unauth = client.post(
        f"/api/v1/households/{hh_id}/members/{member_id}/answers",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"scheme_id": "dyn-student-inst-test", "criterion_key": "institution_type", "answer_value": "government"},
    )
    assert unauth.status_code == 403

    # Invalid answer_value -> 422
    bad_val = client.post(
        f"/api/v1/households/{hh_id}/members/{member_id}/answers",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"scheme_id": "dyn-student-inst-test", "criterion_key": "institution_type", "answer_value": "invalid_option"},
    )
    assert bad_val.status_code == 422

    # Submitting "unsure" keeps INSUFFICIENT_INFORMATION
    unsure_res = client.post(
        f"/api/v1/households/{hh_id}/members/{member_id}/answers",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"scheme_id": "dyn-student-inst-test", "criterion_key": "institution_type", "answer_value": "unsure"},
    )
    assert unsure_res.status_code == 200
    hub_unsure = client.get(
        f"/api/v1/households/{hh_id}/eligibility-hub",
        headers={"Authorization": f"Bearer {student_token}"},
    ).json()
    unsure_entry = next(
        s
        for s in hub_unsure["individual_priority_schemes"]
        if s["member_id"] == member_id and s["scheme_id"] == "dyn-student-inst-test"
    )
    assert unsure_entry["overall_outcome"] == "INSUFFICIENT_INFORMATION"

    # Submitting valid answers upgrades outcome to POTENTIALLY_ELIGIBLE
    ans1 = client.post(
        f"/api/v1/households/{hh_id}/members/{member_id}/answers",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"scheme_id": "dyn-student-inst-test", "criterion_key": "institution_type", "answer_value": "government"},
    )
    assert ans1.status_code == 200
    ans2 = client.post(
        f"/api/v1/households/{hh_id}/members/{member_id}/answers",
        headers={"Authorization": f"Bearer {student_token}"},
        json={"scheme_id": "dyn-student-inst-test", "criterion_key": "previous_benefit_receipt", "answer_value": "no"},
    )
    assert ans2.status_code == 200

    hub2 = client.get(
        f"/api/v1/households/{hh_id}/eligibility-hub",
        headers={"Authorization": f"Bearer {student_token}"},
    )
    assert hub2.status_code == 200
    upgraded = next(
        s
        for s in hub2.json()["individual_priority_schemes"]
        if s["member_id"] == member_id and s["scheme_id"] == "dyn-student-inst-test"
    )
    assert upgraded["overall_outcome"] == "POTENTIALLY_ELIGIBLE"
    assert upgraded["missing_questions"] == []


def test_two_account_household_code_join_approval_rejection_and_isolation():
    # Account A (Admin) & Account B (Joiner) & Account C (Unrelated)
    token_a = _register_and_token("Account A Admin", "9000000041")
    token_b = _register_and_token("Account B Joiner", "9000000042")
    token_c = _register_and_token("Account C Outsider", "9000000043")

    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"full_name": "Account A Admin", "age": 45, "gender": "Male", "aadhaar_last4": "1234", "annual_income": 120000},
    )
    client.put(
        "/api/v1/profiles/me",
        headers={"Authorization": f"Bearer {token_b}"},
        json={
            "full_name": "Account B Joiner",
            "age": 20,
            "gender": "Female",
            "occupation_type": "student",
            "social_category": "SC",
            "annual_income": 80000,
            "aadhaar_last4": "5678",
        },
    )

    # Test 1: Account A creates household -> gets invite_code and is_admin=True
    hh_res = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"household_name": "Two Browser Home", "head_name": "Account A Admin", "district": "Chennai"},
    )
    assert hh_res.status_code == 201
    hh_data = hh_res.json()
    hh_id = hh_data["id"]
    invite_code = hh_data["invite_code"]
    assert hh_data["is_admin"] is True

    # Account B looks up household by invite_code
    lookup = client.get(
        f"/api/v1/households/lookup?invite_code={invite_code}",
        headers={"Authorization": f"Bearer {token_b}"},
    )
    assert lookup.status_code == 200
    assert lookup.json()["household_id"] == hh_id
    assert lookup.json()["household_name"] == "Two Browser Home"

    # Test 2 & 8: Account B submits join request; duplicate request returns 409
    join_res = client.post(
        "/api/v1/households/join",
        headers={"Authorization": f"Bearer {token_b}"},
        json={"invite_code": invite_code, "relation": "Daughter"},
    )
    assert join_res.status_code == 201
    req_id = join_res.json()["id"]
    assert join_res.json()["status"] == "pending"

    dup_join = client.post(
        "/api/v1/households/join",
        headers={"Authorization": f"Bearer {token_b}"},
        json={"invite_code": invite_code, "relation": "Daughter"},
    )
    assert dup_join.status_code == 409

    # Account B sees pending request in /join-requests/mine
    mine_b = client.get("/api/v1/households/join-requests/mine", headers={"Authorization": f"Bearer {token_b}"})
    assert mine_b.status_code == 200
    assert len(mine_b.json()) == 1
    assert mine_b.json()[0]["status"] == "pending"

    # Test 3 & 4: Account A retrieves pending requests; Account C sees none and cannot access A's household
    pending_a = client.get("/api/v1/households/join-requests/pending", headers={"Authorization": f"Bearer {token_a}"})
    assert pending_a.status_code == 200
    assert len(pending_a.json()) == 1
    assert pending_a.json()[0]["id"] == req_id
    assert pending_a.json()[0]["requester_name"] == "Account B Joiner"
    assert pending_a.json()[0]["relation"] == "Daughter"

    pending_c = client.get("/api/v1/households/join-requests/pending", headers={"Authorization": f"Bearer {token_c}"})
    assert pending_c.status_code == 200
    assert pending_c.json() == []

    # Test 11: Unrelated Account C cannot list or decide Account A's requests
    assert (
        client.get(
            f"/api/v1/households/{hh_id}/join-requests",
            headers={"Authorization": f"Bearer {token_c}"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/households/{hh_id}/join-requests/{req_id}/decide",
            headers={"Authorization": f"Bearer {token_c}"},
            json={"decision": "approved"},
        ).status_code
        == 403
    )

    # Test 5 & 9: Account A approves; repeated approval returns 409 without duplicate membership
    app_res = client.post(
        f"/api/v1/households/{hh_id}/join-requests/{req_id}/decide",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"decision": "approved"},
    )
    assert app_res.status_code == 200
    assert app_res.json()["status"] == "approved"

    re_app = client.post(
        f"/api/v1/households/{hh_id}/join-requests/{req_id}/decide",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"decision": "approved"},
    )
    assert re_app.status_code == 409

    # Test 6 & 10: Account B retrieves household membership; profile remains intact; no duplicate members
    b_hhs = client.get("/api/v1/households", headers={"Authorization": f"Bearer {token_b}"})
    assert b_hhs.status_code == 200
    assert len(b_hhs.json()) == 1
    assert b_hhs.json()[0]["id"] == hh_id
    assert b_hhs.json()[0]["is_admin"] is False
    assert len(b_hhs.json()[0]["members"]) == 2
    b_member = next(m for m in b_hhs.json()[0]["members"] if m["name"] == "Account B Joiner")
    assert b_member["age"] == 20
    assert b_member["gender"] == "Female"
    assert b_member["social_category"] == "SC"

    b_prof = client.get("/api/v1/profiles/me", headers={"Authorization": f"Bearer {token_b}"})
    assert b_prof.status_code == 200
    assert b_prof.json()["occupation_type"] == "student"
    assert b_prof.json()["aadhaar_last4"] == "5678"

    # Household Eligibility Hub includes Account B exactly once
    hub_res = client.get(f"/api/v1/households/{hh_id}/eligibility-hub", headers={"Authorization": f"Bearer {token_b}"})
    assert hub_res.status_code == 200
    assert hub_res.json()["member_count"] == 2

    # Test 7: Account C requests to join and Account A rejects -> status persisted, C is not added
    c_join = client.post(
        "/api/v1/households/join",
        headers={"Authorization": f"Bearer {token_c}"},
        json={"invite_code": invite_code, "relation": "Other"},
    )
    assert c_join.status_code == 201
    c_req_id = c_join.json()["id"]

    rej_res = client.post(
        f"/api/v1/households/{hh_id}/join-requests/{c_req_id}/decide",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"decision": "rejected"},
    )
    assert rej_res.status_code == 200
    assert rej_res.json()["status"] == "rejected"
    assert client.get("/api/v1/households", headers={"Authorization": f"Bearer {token_c}"}).json() == []
    mine_c = client.get("/api/v1/households/join-requests/mine", headers={"Authorization": f"Bearer {token_c}"}).json()
    assert mine_c[0]["status"] == "rejected"


def test_household_and_member_update_delete_and_admin_guards():
    admin_token = _register_and_token("Edit Admin", "9000000051")
    member_token = _register_and_token("Edit Member", "9000000052")

    hh = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={
            "household_name": "Original Home",
            "head_name": "Edit Admin",
            "district": "Madurai",
            "annual_income": 100000,
        },
    ).json()
    hh_id = hh["id"]
    head_member_id = hh["members"][0]["id"]

    # Add second member
    added = client.post(
        f"/api/v1/households/{hh_id}/members",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"name": "Brother User", "relation": "Brother", "age": 24, "gender": "Male"},
    )
    assert added.status_code == 201
    m2_id = added.json()["id"]

    # Join member_token via invite code and approve
    join_req = client.post(
        "/api/v1/households/join",
        headers={"Authorization": f"Bearer {member_token}"},
        json={"invite_code": hh["invite_code"], "relation": "Sister"},
    ).json()
    client.post(
        f"/api/v1/households/{hh_id}/join-requests/{join_req['id']}/decide",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"decision": "approved"},
    )

    # Non-admin member cannot update household or members or delete members (403)
    assert (
        client.patch(
            f"/api/v1/households/{hh_id}",
            headers={"Authorization": f"Bearer {member_token}"},
            json={"household_name": "Hijacked Home"},
        ).status_code
        == 403
    )
    assert (
        client.patch(
            f"/api/v1/households/{hh_id}/members/{m2_id}",
            headers={"Authorization": f"Bearer {member_token}"},
            json={"age": 99},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/households/{hh_id}/members/{m2_id}",
            headers={"Authorization": f"Bearer {member_token}"},
        ).status_code
        == 403
    )

    # Admin updates household details while preserving unrelated fields
    upd_hh = client.patch(
        f"/api/v1/households/{hh_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"district": "Coimbatore", "has_ration_card": True, "ration_card_category": "PHH"},
    )
    assert upd_hh.status_code == 200
    assert upd_hh.json()["household_name"] == "Original Home"
    assert upd_hh.json()["district"] == "Coimbatore"
    assert upd_hh.json()["has_ration_card"] is True
    assert upd_hh.json()["ration_card_category"] == "PHH"

    # Admin updates member
    upd_m = client.patch(
        f"/api/v1/households/{hh_id}/members/{m2_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"age": 25, "relation": "Cousin"},
    )
    assert upd_m.status_code == 200
    assert upd_m.json()["age"] == 25
    assert upd_m.json()["relation"] == "Cousin"

    # Admin cannot delete themselves (409)
    del_head = client.delete(
        f"/api/v1/households/{hh_id}/members/{head_member_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert del_head.status_code == 409

    # Admin deletes non-admin member
    del_m2 = client.delete(
        f"/api/v1/households/{hh_id}/members/{m2_id}",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert del_m2.status_code == 200
    refreshed = client.get(f"/api/v1/households/{hh_id}", headers={"Authorization": f"Bearer {admin_token}"}).json()
    assert all(m["id"] != m2_id for m in refreshed["members"])


def test_multi_account_identity_profile_and_household_isolation():
    token_a = _register_and_token("Laptop User", "9000000061")
    token_b = _register_and_token("Phone User", "9000000062")

    me_a = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"}).json()
    me_b = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"}).json()
    assert me_a["id"] != me_b["id"]

    prof_a = client.get("/api/v1/profiles/me", headers={"Authorization": f"Bearer {token_a}"}).json()
    prof_b = client.get("/api/v1/profiles/me", headers={"Authorization": f"Bearer {token_b}"}).json()
    assert prof_a["id"] != prof_b["id"]
    assert prof_a["user_id"] == me_a["id"]
    assert prof_b["user_id"] == me_b["id"]

    # Invalid/missing token rejected
    assert client.get("/api/v1/households").status_code == 401
    assert client.get("/api/v1/households", headers={"Authorization": "Bearer invalid.jwt.token"}).status_code == 401

    # Laptop User creates household -> only Laptop User is member; Phone User is excluded
    hh_a = client.post(
        "/api/v1/households",
        headers={"Authorization": f"Bearer {token_a}"},
        json={"household_name": "Laptop Only Home", "head_name": "Laptop User", "district": "Chennai"},
    ).json()
    assert len(hh_a["members"]) == 1
    assert hh_a["members"][0]["user_id"] == me_a["id"]

    assert client.get("/api/v1/households", headers={"Authorization": f"Bearer {token_b}"}).json() == []
    assert client.get(f"/api/v1/households/{hh_a['id']}", headers={"Authorization": f"Bearer {token_b}"}).status_code == 403
    assert (
        client.patch(
            f"/api/v1/households/{hh_a['id']}",
            headers={"Authorization": f"Bearer {token_b}"},
            json={"household_name": "Tampered"},
        ).status_code
        == 403
    )
