from fastapi.testclient import TestClient

from app.core.database import Base, engine
from app.main import app
from app.services.eligibility_engine import (
    CRITERION_CONFLICTING,
    CRITERION_MATCHED,
    CRITERION_NOT_MATCHED,
    CRITERION_UNVERIFIED,
    OUTCOME_CONDITIONAL,
    OUTCOME_CONFLICTING,
    OUTCOME_INSUFFICIENT,
    OUTCOME_NOT_ELIGIBLE,
    OUTCOME_POTENTIALLY_ELIGIBLE,
    OUTCOME_REQUIRES_VERIFICATION,
    evaluate_scheme,
)

Base.metadata.create_all(bind=engine)
client = TestClient(app)


def test_engine_boundaries_and_nested_and_or() -> None:
    rules = [
        {"field": "age", "min": 18, "max": 60, "mandatory": True},
        {
            "operator": "OR",
            "mandatory": True,
            "conditions": [
                {"field": "occupation", "eq": "farmer"},
                {"field": "household_income", "max": 120000},
            ],
        },
    ]
    res = evaluate_scheme(rules, profile_data={"dob": "1995-05-10", "occupation": "weaver"}, household_data={"household_income": 100000})
    assert res["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE

    fail_age = evaluate_scheme(rules, profile_data={"age": 17, "occupation": "farmer"})
    assert fail_age["overall_outcome"] == OUTCOME_NOT_ELIGIBLE


def test_engine_unsure_never_matched_and_conflict_detection() -> None:
    rules = [{"field": "is_farmer", "eq": "yes", "mandatory": True}]
    unsure_res = evaluate_scheme(rules, answers={"is_farmer": "unsure"})
    assert unsure_res["overall_outcome"] == OUTCOME_INSUFFICIENT
    assert unsure_res["criterion_results"][0]["evaluation_status"] == CRITERION_UNVERIFIED

    conflict_res = evaluate_scheme(rules, profile_data={"is_farmer": "yes"}, answers={"is_farmer": "no"})
    assert conflict_res["overall_outcome"] == OUTCOME_CONFLICTING
    assert conflict_res["criterion_results"][0]["evaluation_status"] == CRITERION_CONFLICTING


def test_engine_mandatory_failure_overrides_missing_and_optional_gives_conditional() -> None:
    rules = [
        {"field": "income", "max": 100000, "mandatory": True},
        {"field": "district", "eq": "chennai", "mandatory": True},
    ]
    res = evaluate_scheme(rules, profile_data={"income": 250000})
    assert res["overall_outcome"] == OUTCOME_NOT_ELIGIBLE
    assert res["criterion_results"][0]["evaluation_status"] == CRITERION_NOT_MATCHED
    assert res["criterion_results"][1]["evaluation_status"] == CRITERION_UNVERIFIED

    opt_rules = [
        {"field": "income", "max": 100000, "mandatory": True},
        {"field": "has_ration_card", "eq": "yes", "mandatory": False},
    ]
    opt_res = evaluate_scheme(opt_rules, profile_data={"income": 80000, "has_ration_card": "no"})
    assert opt_res["overall_outcome"] == OUTCOME_CONDITIONAL

    empty_res = evaluate_scheme([], profile_data={"income": 80000})
    assert empty_res["overall_outcome"] == OUTCOME_REQUIRES_VERIFICATION


def test_eligibility_api_assess_multi_and_reassess() -> None:
    client.post(
        "/api/v1/auth/register",
        json={"phone": "+919876500031", "password": "Password123!", "full_name": "Elig Citizen"},
    )
    login = client.post("/api/v1/auth/login", json={"phone": "+919876500031", "password": "Password123!"})
    token = login.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Multi-assess on seeded or existing schemes (at least 1 if present, or empty list if none)
    schemes_res = client.get("/api/v1/schemes?limit=2")
    scheme_ids = [s["id"] for s in schemes_res.json()["items"]]
    if scheme_ids:
        multi = client.post(
            "/api/v1/eligibility/assess-multi",
            headers=headers,
            json={"scheme_ids": scheme_ids},
        )
        assert multi.status_code == 200
        assert len(multi.json()) == len(scheme_ids)

        first_id = multi.json()[0]["id"]
        reassess = client.post(f"/api/v1/eligibility/assessments/{first_id}/reassess", headers=headers)
        assert reassess.status_code == 200
        assert "previous_outcome" in reassess.json()


def test_household_member_scopes_and_no_cross_member_contamination() -> None:
    rules = [
        {"field": "occupation", "operator": "EQ", "expected_value": "farmer", "scope": "APPLICANT", "mandatory": True},
        {"field": "age", "operator": "GTE", "expected_value": 60, "scope": "ANY_MEMBER", "mandatory": True},
        {"field": "is_student", "operator": "BOOLEAN_TRUE", "expected_value": True, "scope": "SPECIFIC_RELATIONSHIP", "relationship": "daughter", "mandatory": True},
    ]
    members = [
        {"id": "m1", "name": "Ramasamy", "relationship": "father", "age": 67, "is_student": False},
        {"id": "m2", "name": "Priya", "relationship": "daughter", "age": 19, "is_student": True},
    ]
    res = evaluate_scheme(
        rules,
        profile_data={"age": 42, "occupation": "farmer"},
        household_members=members,
    )
    assert res["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    assert res["criterion_results"][1]["matched_member"] == "Ramasamy"
    assert res["criterion_results"][2]["matched_member"] == "Priya"

    # Cross-member check: applicant is NOT >=60 if scope is APPLICANT
    applicant_senior = evaluate_scheme(
        [{"field": "age", "operator": "GTE", "expected_value": 60, "scope": "APPLICANT", "mandatory": True}],
        profile_data={"age": 42},
        household_members=members,
    )
    assert applicant_senior["overall_outcome"] == OUTCOME_NOT_ELIGIBLE


def test_backend_profile_completion_enforcement() -> None:
    client.post(
        "/api/v1/auth/register",
        json={"phone": "+919876500099", "password": "Password123!", "full_name": "Incomplete User"},
    )
    tok = client.post("/api/v1/auth/login", json={"phone": "+919876500099", "password": "Password123!"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    # Incomplete profile must be rejected with 400
    fail_res = client.post("/api/v1/profiles/me/complete", headers=headers)
    assert fail_res.status_code == 400
    assert "missing mandatory fields" in fail_res.json()["error"]["message"].lower()

    # Complete all 5 steps -> succeeds
    client.put(
        "/api/v1/profiles/me",
        headers=headers,
        json={
            "full_name": "Complete User",
            "phone_number": "9876500099",
            "gender": "Female",
            "age": 28,
            "marital_status": "married",
            "education_level": "graduate",
            "occupation_type": "farmer",
            "annual_income": 90000,
            "housing_type": "own",
            "roof_type": "pucca",
            "social_category": "sc",
        },
    )
    ok_res = client.post("/api/v1/profiles/me/complete", headers=headers)
    assert ok_res.status_code == 200
    assert ok_res.json()["completion_percentage"] == 100


def test_nine_synthetic_profiles_and_boundaries() -> None:
    # 1. Small Farmer
    farmer_rules = [
        {"field": "occupation", "operator": "EQ", "expected_value": "farmer", "mandatory": True},
        {"field": "land_holding_acres", "operator": "LTE", "expected_value": 5.0, "mandatory": True},
        {"field": "annual_income", "operator": "LTE", "expected_value": 200000, "mandatory": True},
    ]
    assert evaluate_scheme(farmer_rules, profile_data={"occupation": "farmer", "land_holding_acres": 2.0, "annual_income": 200000})["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    assert evaluate_scheme(farmer_rules, profile_data={"occupation": "farmer", "land_holding_acres": 2.0, "annual_income": 200001})["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # 2. SC/ST Student
    sc_student_rules = [
        {"field": "is_student_enrolled", "operator": "BOOLEAN_TRUE", "expected_value": True, "mandatory": True},
        {"field": "social_category", "operator": "IN", "expected_value": ["sc", "st"], "mandatory": True},
    ]
    assert evaluate_scheme(sc_student_rules, profile_data={"is_student_enrolled": True, "social_category": "sc"})["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    assert evaluate_scheme(sc_student_rules, profile_data={"is_student_enrolled": True, "social_category": "bc"})["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # 3. Senior Citizen (exact boundary 60 vs 59)
    senior_rules = [{"field": "age", "operator": "GTE", "expected_value": 60, "mandatory": True}]
    assert evaluate_scheme(senior_rules, profile_data={"age": 60})["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    assert evaluate_scheme(senior_rules, profile_data={"age": 59})["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # 4. Woman-Headed Household
    woman_rules = [{"field": "gender", "operator": "EQ", "expected_value": "Female", "mandatory": True}]
    assert evaluate_scheme(woman_rules, profile_data={"gender": "Female"})["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE

    # 5. Person with Disability (>=40%)
    dis_rules = [
        {"field": "differently_abled", "operator": "BOOLEAN_TRUE", "expected_value": True, "mandatory": True},
        {"field": "disability_percentage", "operator": "GTE", "expected_value": 40, "mandatory": True},
    ]
    assert evaluate_scheme(dis_rules, profile_data={"differently_abled": True, "disability_percentage": 40})["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    assert evaluate_scheme(dis_rules, profile_data={"differently_abled": True, "disability_percentage": 35})["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # 6. Unemployed Youth (BETWEEN 18 and 35)
    youth_rules = [
        {"field": "occupation", "operator": "EQ", "expected_value": "unemployed", "mandatory": True},
        {"field": "age", "operator": "BETWEEN", "expected_value": [18, 35], "mandatory": True},
    ]
    assert evaluate_scheme(youth_rules, profile_data={"occupation": "unemployed", "age": 18})["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
    assert evaluate_scheme(youth_rules, profile_data={"occupation": "unemployed", "age": 36})["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # 7. Mixed Household (no cross-member contamination)
    mixed_members = [
        {"id": "m1", "name": "Father", "relationship": "father", "age": 67, "occupation": "retired"},
        {"id": "m2", "name": "Daughter", "relationship": "daughter", "age": 19, "occupation": "student"},
    ]
    assert evaluate_scheme(
        [{"field": "age", "operator": "GTE", "expected_value": 60, "scope": "APPLICANT", "mandatory": True}],
        profile_data={"age": 42},
        household_members=mixed_members,
    )["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # 8. Incomplete Profile -> INSUFFICIENT_INFORMATION (never POTENTIALLY_ELIGIBLE)
    assert evaluate_scheme(farmer_rules, profile_data={"occupation": "farmer"})["overall_outcome"] == OUTCOME_INSUFFICIENT

    # 9. Conflicting Profile -> CONFLICTING_INFORMATION
    assert evaluate_scheme(farmer_rules, profile_data={"occupation": "farmer"}, answers={"occupation": "student"})["overall_outcome"] == OUTCOME_CONFLICTING


def test_authoritative_recommendations_endpoint() -> None:
    client.post(
        "/api/v1/auth/register",
        json={"phone": "+919876500088", "password": "Password123!", "full_name": "Rec User"},
    )
    tok = client.post("/api/v1/auth/login", json={"phone": "+919876500088", "password": "Password123!"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    res = client.get("/api/v1/eligibility/recommendations", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert "items" in body
    assert "diagnostic" in body


def test_optional_unknown_and_nested_not_with_household_members() -> None:
    # Optional unknown condition must NOT block POTENTIALLY_ELIGIBLE
    rules = [
        {"field": "age", "operator": "GTE", "expected_value": 18, "mandatory": True},
        {"field": "optional_skill_cert", "operator": "BOOLEAN_TRUE", "expected_value": True, "mandatory": False},
        {
            "operator": "NOT",
            "mandatory": True,
            "conditions": [{"field": "occupation", "operator": "EQ", "expected_value": "government"}],
        },
        {
            "operator": "OR",
            "mandatory": True,
            "conditions": [
                {"field": "age", "operator": "GTE", "expected_value": 60, "scope": "SPECIFIC_RELATIONSHIP", "relationship": "father"},
                {"field": "age", "operator": "GTE", "expected_value": 60, "scope": "APPLICANT"},
            ],
        },
    ]
    out = evaluate_scheme(
        rules,
        profile_data={"age": 30, "occupation": "farmer"},
        household_members=[{"id": "m1", "name": "Father", "relationship": "father", "age": 66}],
    )
    assert out["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE
