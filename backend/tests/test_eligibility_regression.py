"""Permanent regression test suite for URIMAI ARAM eligibility engine semantics."""

from app.services.eligibility_engine import (
    OUTCOME_CONDITIONAL,
    OUTCOME_CONFLICTING,
    OUTCOME_INSUFFICIENT,
    OUTCOME_NOT_ELIGIBLE,
    OUTCOME_POTENTIALLY_ELIGIBLE,
    OUTCOME_REQUIRES_VERIFICATION,
    evaluate_catalogue_criteria,
    evaluate_scheme,
)


BASE_RULES = [
    {"field": "state", "operator": "EQ", "expected_value": "Tamil Nadu", "mandatory": True, "label": "TN Resident"},
    {"field": "annual_income", "operator": "LTE", "expected_value": 250000, "mandatory": True, "label": "Income <= 2.5L"},
    {"field": "social_category", "operator": "IN", "expected_value": ["sc", "st"], "mandatory": True, "label": "SC/ST"},
]


def test_all_mandatory_satisfied_returns_potentially_eligible() -> None:
    res = evaluate_scheme(
        BASE_RULES,
        profile_data={"state": "Tamil Nadu", "annual_income": 120000, "social_category": "sc"},
    )
    assert res["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE


def test_missing_income_community_or_occupation_returns_insufficient_never_not_eligible() -> None:
    # Missing income
    r1 = evaluate_scheme(BASE_RULES, profile_data={"state": "Tamil Nadu", "social_category": "sc"})
    assert r1["overall_outcome"] == OUTCOME_INSUFFICIENT

    # Missing community
    r2 = evaluate_scheme(BASE_RULES, profile_data={"state": "Tamil Nadu", "annual_income": 100000})
    assert r2["overall_outcome"] == OUTCOME_INSUFFICIENT

    # Missing occupation where required
    occ_rules = [
        {"field": "state", "operator": "EQ", "expected_value": "Tamil Nadu", "mandatory": True},
        {"field": "occupation", "operator": "EQ", "expected_value": "farmer", "mandatory": True},
    ]
    r3 = evaluate_scheme(occ_rules, profile_data={"state": "Tamil Nadu"})
    assert r3["overall_outcome"] == OUTCOME_INSUFFICIENT


def test_optional_criterion_failure_returns_conditional() -> None:
    rules = [
        {"field": "state", "operator": "EQ", "expected_value": "Tamil Nadu", "mandatory": True},
        {"field": "bpl_status", "operator": "EQ", "expected_value": True, "mandatory": False},
    ]
    res = evaluate_scheme(rules, profile_data={"state": "Tamil Nadu", "bpl_status": False})
    assert res["overall_outcome"] == OUTCOME_CONDITIONAL


def test_mandatory_definitive_failure_returns_not_eligible() -> None:
    res = evaluate_scheme(
        BASE_RULES,
        profile_data={"state": "Tamil Nadu", "annual_income": 120000, "social_category": "oc"},
    )
    assert res["overall_outcome"] == OUTCOME_NOT_ELIGIBLE


def test_conflicting_profile_and_answer_returns_conflicting() -> None:
    res = evaluate_scheme(
        [{"field": "occupation", "operator": "EQ", "expected_value": "farmer", "mandatory": True}],
        profile_data={"occupation": "farmer"},
        answers={"occupation": "student"},
    )
    assert res["overall_outcome"] == OUTCOME_CONFLICTING


def test_empty_rules_returns_requires_official_verification() -> None:
    res = evaluate_scheme([], profile_data={"state": "Tamil Nadu"})
    assert res["overall_outcome"] == OUTCOME_REQUIRES_VERIFICATION


def test_nested_and_or_unknown_semantics() -> None:
    or_rules = [
        {
            "operator": "OR",
            "mandatory": True,
            "conditions": [
                {"field": "bpl_status", "operator": "EQ", "expected_value": True},
                {"field": "annual_income", "operator": "LTE", "expected_value": 100000},
            ],
        }
    ]
    # True OR Unknown -> POTENTIALLY_ELIGIBLE
    r_true_or_unk = evaluate_scheme(or_rules, profile_data={"bpl_status": True})
    assert r_true_or_unk["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE

    # False OR Unknown -> INSUFFICIENT_INFORMATION
    r_false_or_unk = evaluate_scheme(or_rules, profile_data={"bpl_status": False})
    assert r_false_or_unk["overall_outcome"] == OUTCOME_INSUFFICIENT

    and_rules = [
        {
            "operator": "AND",
            "mandatory": True,
            "conditions": [
                {"field": "state", "operator": "EQ", "expected_value": "Tamil Nadu"},
                {"field": "annual_income", "operator": "LTE", "expected_value": 100000},
            ],
        }
    ]
    # False AND Unknown -> NOT_ELIGIBLE_KNOWN_RULES
    r_false_and_unk = evaluate_scheme(and_rules, profile_data={"state": "Kerala"})
    assert r_false_and_unk["overall_outcome"] == OUTCOME_NOT_ELIGIBLE

    # True AND Unknown -> INSUFFICIENT_INFORMATION
    r_true_and_unk = evaluate_scheme(and_rules, profile_data={"state": "Tamil Nadu"})
    assert r_true_and_unk["overall_outcome"] == OUTCOME_INSUFFICIENT


def test_household_and_member_level_scoping() -> None:
    rules = [
        {"field": "household_income", "operator": "LTE", "expected_value": 300000, "mandatory": True},
        {"field": "age", "operator": "GTE", "expected_value": 60, "scope": "ANY_MEMBER", "mandatory": True},
    ]
    res = evaluate_scheme(
        rules,
        profile_data={"age": 30},
        household_data={"household_income": 200000},
        household_members=[
            {"id": "m1", "name": "Ravi", "relationship": "Head", "age": 30},
            {"id": "m2", "name": "Lakshmi", "relationship": "Mother", "age": 65},
        ],
    )
    assert res["overall_outcome"] == OUTCOME_POTENTIALLY_ELIGIBLE


def test_catalogue_evaluation_preserves_unknown_and_rejects_only_confirmed_failure() -> None:
    catalogue_items = [
        {"requirement_en": "Resident of Tamil Nadu.", "mandatory": True},
        {"requirement_en": "Annual family income up to ₹3 lakh.", "mandatory": True},
    ]
    res = evaluate_catalogue_criteria(
        catalogue_items,
        profile_data={"state": "Tamil Nadu"},
        household_data={"state": "Tamil Nadu"},
    )
    assert res["overall_outcome"] == OUTCOME_INSUFFICIENT

    res_fail = evaluate_catalogue_criteria(
        catalogue_items,
        profile_data={"state": "Tamil Nadu", "annual_income": 500000},
        household_data={"state": "Tamil Nadu", "annual_income": 500000},
    )
    assert res_fail["overall_outcome"] == OUTCOME_NOT_ELIGIBLE
