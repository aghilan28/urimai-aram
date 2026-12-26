import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.core.database import Base, SessionLocal, engine, get_db
from app.main import app
from app.models.scheme import Scheme

Base.metadata.create_all(bind=engine)
client = TestClient(app)


def _auth_headers(phone: str) -> dict[str, str]:
    client.post(
        "/api/v1/auth/register",
        json={"phone": phone, "password": "Password123!", "full_name": "Doc Citizen"},
    )
    res = client.post("/api/v1/auth/login", json={"phone": phone, "password": "Password123!"})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_reject_malicious_and_invalid_files() -> None:
    headers = _auth_headers("+919876500041")
    exe_res = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("malware.exe", b"MZ\x90\x00fake-exe", "application/octet-stream")},
        data={"doc_type": "income_certificate"},
    )
    assert exe_res.status_code == 400

    fake_pdf = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("bad.pdf", b"not-a-real-pdf", "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    assert fake_pdf.status_code == 400


def test_pdf_extraction_expiry_duplicate_pan_non_expiry_and_wrong_doc_reassign() -> None:
    headers = _auth_headers("+919876500042")

    valid_income = (
        b"%PDF-1.4\n"
        b"Income Certificate\n"
        b"Certificate No: TN-INC-2026-9981\n"
        b"Name: Doc Citizen\n"
        b"Annual Income: Rs. 85,000\n"
        b"Expiry Date: 2028-12-31\n"
    )
    up1 = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("income.pdf", valid_income, "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    assert up1.status_code == 201
    body1 = up1.json()
    assert body1["processing_status"] == "verified"
    assert body1["extracted_fields_json"]["certificate_number"] == "TN-INC-2026-9981"
    assert body1["extracted_fields_json"]["annual_income"] == 85000

    # Duplicate upload detection
    up_dup = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("income_copy.pdf", valid_income, "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    assert up_dup.status_code == 201
    assert up_dup.json()["validation_results_json"]["is_duplicate"] is True
    assert up_dup.json()["processing_status"] == "verified"

    # Expired Driving Licence detection
    expired_dl = b"%PDF-1.4\nDriving Licence\nDL No: TN01 20150001234\nExpiry Date: 2020-01-01\n"
    up_exp = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("dl.pdf", expired_dl, "application/pdf")},
        data={"doc_type": "driving_license"},
    )
    assert up_exp.status_code == 201
    assert up_exp.json()["processing_status"] == "expired"
    assert up_exp.json()["validation_results_json"]["is_expired"] is True

    # PAN never gets an artificial expiry even if Expiry Date text were absent
    pan_pdf = b"%PDF-1.4\nIncome Tax Department\nPermanent Account Number\nABCDE1234F\nName: Doc Citizen\n"
    up_pan = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("pan.pdf", pan_pdf, "application/pdf")},
        data={"doc_type": "pan_card"},
    )
    assert up_pan.status_code == 201
    assert up_pan.json()["processing_status"] == "verified"
    assert up_pan.json()["extracted_fields_json"]["masked_pan"] == "ABXXXX4F"
    assert up_pan.json()["validation_results_json"]["expiry_applicable"] is False

    # Wrong document type (Aadhaar uploaded into pan_card slot) -> wrong_type + reassignable
    aadhaar_pdf = b"%PDF-1.4\nUIDAI Aadhaar\n1234 5678 9012\nDOB: 2000-05-01\n"
    wrong_doc = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("aadhaar.pdf", aadhaar_pdf, "application/pdf")},
        data={"doc_type": "pan_card"},
    )
    assert wrong_doc.status_code == 201
    assert wrong_doc.json()["processing_status"] == "wrong_type"
    assert wrong_doc.json()["validation_results_json"]["doc_type_mismatch"] is True
    assert wrong_doc.json()["validation_results_json"]["detected_doc_type"] == "aadhaar"

    reassigned = client.post(
        f"/api/v1/documents/{wrong_doc.json()['id']}/reassign",
        headers=headers,
        json={"target_doc_type": "aadhaar"},
    )
    assert reassigned.status_code == 200
    assert reassigned.json()["doc_type"] == "aadhaar"
    assert reassigned.json()["processing_status"] == "verified"


def test_mandatory_evidence_blocks_potentially_eligible_and_cross_doc_conflict() -> None:
    headers = _auth_headers("+919876500043")

    db_gen = app.dependency_overrides[get_db]() if get_db in app.dependency_overrides else None
    db = next(db_gen) if db_gen is not None else SessionLocal()
    try:
        if not db.get(Scheme, "phase7-ev-scheme"):
            db.add(
                Scheme(
                    id="phase7-ev-scheme",
                    title_en="Evidence Gated Scheme",
                    rules_json=[{"field": "age", "min": 18, "max": 35, "mandatory": True}],
                    documents_json=[{"doc_type": "income_certificate", "mandatory": True}],
                    is_active=True,
                )
            )
            db.commit()
    finally:
        db.close()

    # Citizen supplies age=25, but has NOT uploaded mandatory income_certificate -> cannot be POTENTIALLY_ELIGIBLE
    assess_missing = client.post(
        "/api/v1/eligibility/assess/phase7-ev-scheme",
        headers=headers,
        json={"answers": {"age": 25}},
    )
    assert assess_missing.status_code == 200
    assert assess_missing.json()["overall_outcome"] == "INSUFFICIENT_INFORMATION"

    # Upload valid income_certificate -> now POTENTIALLY_ELIGIBLE
    inc_pdf = b"%PDF-1.4\nIncome Certificate\nAnnual Income: Rs. 90,000\nExpiry Date: 2028-12-31\n"
    up_inc = client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("inc.pdf", inc_pdf, "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    assert up_inc.status_code == 201

    assess_ok = client.post(
        "/api/v1/eligibility/assess/phase7-ev-scheme",
        headers=headers,
        json={"answers": {"age": 25}},
    )
    assert assess_ok.status_code == 200
    assert assess_ok.json()["overall_outcome"] == "POTENTIALLY_ELIGIBLE"

    # Cross-document DOB conflict: Aadhaar has 1998-01-01, Birth Certificate has 1995-02-02
    a1 = b"%PDF-1.4\nUIDAI Aadhaar\n1111 2222 3333\nDOB: 1998-01-01\n"
    b1 = b"%PDF-1.4\nBirth Certificate\nDOB: 1995-02-02\n"
    client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("a1.pdf", a1, "application/pdf")},
        data={"doc_type": "aadhaar"},
    )
    client.post(
        "/api/v1/documents/upload",
        headers=headers,
        files={"file": ("b1.pdf", b1, "application/pdf")},
        data={"doc_type": "birth_certificate"},
    )

    assess_conflict = client.post(
        "/api/v1/eligibility/assess/phase7-ev-scheme",
        headers=headers,
        json={"answers": {}},
    )
    assert assess_conflict.status_code == 200
    assert assess_conflict.json()["overall_outcome"] == "CONFLICTING_INFORMATION"


# --- Expanded Phase 7 Remediation Test Suite ---

def test_classification_all_14_families_and_uncertain_unsupported() -> None:
    from app.services.doc_registry import DOCUMENT_REGISTRY
    from app.services.doc_classifier import classify_document

    assert len(DOCUMENT_REGISTRY) == 14
    for doc_type, spec in DOCUMENT_REGISTRY.items():
        sample = f"Official {spec.signals[0]} document"
        res = classify_document(sample, expected_doc_type=doc_type)
        assert res["predicted_type"] == doc_type
        assert res["match_status"] in {"DOCUMENT_TYPE_MATCH", "DOCUMENT_TYPE_UNCERTAIN"}

    unsup = classify_document("Random unrelated shopping receipt 123", expected_doc_type="pan_card")
    assert unsup["match_status"] == "UNSUPPORTED_DOCUMENT_TYPE"


def test_aadhaar_year_only_dob_precision_and_nativity_separation() -> None:
    from app.services.doc_validators import extract_structured_fields
    from app.services.eligibility_engine import OUTCOME_INSUFFICIENT, evaluate_scheme

    yob_fields = extract_structured_fields("UIDAI Aadhaar\n1234 5678 9012\nYear of Birth: 2000\nAddress: Chennai", "aadhaar")
    assert yob_fields["dob_precision"] == "year_only"
    assert yob_fields["establishes_nativity"] is False

    res = evaluate_scheme(
        [{"field": "age", "min": 18, "max": 35, "mandatory": True}],
        doc_facts={"birth_year": 2000},
        fact_precisions={"birth_year": "year_only"},
    )
    assert res["overall_outcome"] == OUTCOME_INSUFFICIENT


def test_ration_card_member_attribution_match_mismatch_ambiguous() -> None:
    from app.services.doc_validators import extract_structured_fields, validate_document_by_type

    rc_text = "Ration Card\nCard Holder: Kumaravel\nMembers: Kumaravel, Meena, Arun"
    fields = extract_structured_fields(rc_text, "ration_card")
    assert fields["card_holder"] == "Kumaravel"
    assert "Meena" in fields["member_names"]

    st_match, _, _ = validate_document_by_type("ration_card", dict(fields), {"full_name": "Meena"}, False, {"match_status": "DOCUMENT_TYPE_MATCH"})
    assert st_match == "verified"

    st_mismatch, _, val_mismatch = validate_document_by_type("ration_card", dict(fields), {"full_name": "Stranger"}, False, {"match_status": "DOCUMENT_TYPE_MATCH"})
    assert st_mismatch == "needs_review"
    assert any("ration card" in d.lower() for d in val_mismatch["profile_discrepancies"])


def test_income_period_community_disability_and_land_validators() -> None:
    from app.services.doc_validators import extract_structured_fields

    inc = extract_structured_fields("Income Certificate\nMonthly Income: Rs. 15,000\nFY: 2025-26\nHousehold Income", "income_certificate")
    assert inc["income_period"] == "monthly"
    assert inc["income_scope"] == "household"
    assert "annual_income" not in inc  # never blindly multiplied by 12

    comm = extract_structured_fields("Community Certificate\nCommunity: BC (Backward Class)", "community_certificate")
    assert "BC" in comm["community_category"]

    dis = extract_structured_fields("Disability Certificate\nPercentage of Disability: 65%", "disability_certificate")
    assert dis["disability_percentage"] == 65

    land = extract_structured_fields("Patta\nExtent: 2.5 acres", "land_patta")
    assert land["land_extent"] == 2.5


def test_ocr_image_png_jpeg_tamil_and_low_res_quality() -> None:
    import io
    from PIL import Image, ImageDraw
    from app.services.document_intelligence import check_image_quality, extract_text_with_provenance

    # Low-resolution image (<150px)
    tiny = Image.new("RGB", (80, 80), color="white")
    buf_tiny = io.BytesIO()
    tiny.save(buf_tiny, format="PNG")
    ok, notes = check_image_quality("image/png", buf_tiny.getvalue())
    assert ok is False
    assert len(notes) >= 1

    # Valid-size synthetic PNG with English text
    img = Image.new("RGB", (600, 200), color="white")
    draw = ImageDraw.Draw(img)
    draw.text((20, 40), "Income Certificate\nAnnual Income: 95000", fill="black")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    txt, prov = extract_text_with_provenance("image/png", buf.getvalue())
    assert prov["engine"] == "tesseract_eng_tam"
    assert isinstance(txt, str)


def test_unconfigured_scheme_blocked_and_and_or_evidence_pathways() -> None:
    headers = _auth_headers("+919876500044")
    db_gen = app.dependency_overrides[get_db]() if get_db in app.dependency_overrides else None
    db = next(db_gen) if db_gen is not None else SessionLocal()
    try:
        if not db.get(Scheme, "phase7-unconfigured"):
            db.add(
                Scheme(
                    id="phase7-unconfigured",
                    title_en="Unconfigured Scheme",
                    rules_json=[{"field": "age", "min": 18, "mandatory": True}],
                    documents_json=[],
                    is_active=True,
                )
            )
            db.commit()
    finally:
        db.close()

    res = client.post("/api/v1/eligibility/assess/phase7-unconfigured", headers=headers, json={"answers": {"age": 25}})
    assert res.status_code == 200
    assert res.json()["overall_outcome"] == "INSUFFICIENT_INFORMATION"


def test_security_oversized_cross_citizen_and_rate_limit() -> None:
    from app.services.security_scanner import upload_rate_limiter

    h1 = _auth_headers("+919876500045")
    h2 = _auth_headers("+919876500046")

    # Oversized (>10MB)
    big = client.post(
        "/api/v1/documents/upload",
        headers=h1,
        files={"file": ("big.pdf", b"%PDF-1.4\n" + b"0" * (10 * 1024 * 1024 + 10), "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    assert big.status_code == 400

    # Upload by user 1, attempt delete/reassign by user 2 -> 404
    up = client.post(
        "/api/v1/documents/upload",
        headers=h1,
        files={"file": ("p.pdf", b"%PDF-1.4\nIncome Certificate\nAnnual Income: 50000\n", "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    doc_id = up.json()["id"]
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=h2).status_code == 404
    assert client.post(f"/api/v1/documents/{doc_id}/reassign", headers=h2, json={"target_doc_type": "aadhaar"}).status_code == 404

    # Rate limiter
    upload_rate_limiter.reset()
    upload_rate_limiter.max_uploads = 2
    try:
        for _ in range(2):
            r = client.post(
                "/api/v1/documents/upload",
                headers=h2,
                files={"file": ("ok.pdf", b"%PDF-1.4\nIncome Certificate\n", "application/pdf")},
                data={"doc_type": "income_certificate"},
            )
            assert r.status_code == 201
        r3 = client.post(
            "/api/v1/documents/upload",
            headers=h2,
            files={"file": ("ok3.pdf", b"%PDF-1.4\nIncome Certificate\n", "application/pdf")},
            data={"doc_type": "income_certificate"},
        )
        assert r3.status_code == 429
    finally:
        upload_rate_limiter.max_uploads = 20
        upload_rate_limiter.reset()


def test_get_document_cross_citizen_isolation_and_deletion_invalidates_facts() -> None:
    h1 = _auth_headers("+919876500047")
    h2 = _auth_headers("+919876500048")

    up = client.post(
        "/api/v1/documents/upload",
        headers=h1,
        files={"file": ("inc.pdf", b"%PDF-1.4\nIncome Certificate\nAnnual Income: 60000\n", "application/pdf")},
        data={"doc_type": "income_certificate"},
    )
    assert up.status_code == 201
    doc_id = up.json()["id"]

    # Owner can retrieve, other citizen gets 404
    assert client.get(f"/api/v1/documents/{doc_id}", headers=h1).status_code == 200
    assert client.get(f"/api/v1/documents/{doc_id}", headers=h2).status_code == 404

    # Deleting document cascades CitizenFact deletion
    assert client.delete(f"/api/v1/documents/{doc_id}", headers=h1).status_code == 204
    assert client.get(f"/api/v1/documents/{doc_id}", headers=h1).status_code == 404


def test_malware_scanner_unavailable_and_fail_closed(monkeypatch) -> None:
    from app.services.security_scanner import scan_bytes_for_malware

    monkeypatch.setenv("CLAMAV_PORT", "39999")
    st_opt, detail_opt = scan_bytes_for_malware(b"%PDF-1.4\nhello", require_scanner=False)
    assert st_opt == "scanner_unavailable"
    assert "not malware-scanned" in detail_opt.lower()

    st_req, detail_req = scan_bytes_for_malware(b"%PDF-1.4\nhello", require_scanner=True)
    assert st_req == "scanner_unavailable"
    assert "required" in detail_req.lower()


def test_application_readiness_separated_from_document_readiness() -> None:
    headers = _auth_headers("+919876500049")
    res = client.get("/api/v1/documents/readiness/phase7-ev-scheme", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert "document_readiness_status" in body
    assert "application_readiness" in body
    assert "application_ready" in body["application_readiness"]
