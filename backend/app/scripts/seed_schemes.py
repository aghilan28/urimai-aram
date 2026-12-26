import json
from pathlib import Path

from app.core.database import SessionLocal
from app.models.scheme import Scheme

DATA_DIR = Path(__file__).resolve().parents[3] / "src" / "data"
CATALOG_FILES = [
    "master_schemes.json",
    "tier1_records.json",
    "tier2_records.json",
    "tier3_records.json",
    "tier4_records.json",
    "tier5_records.json",
    "tier6_records.json",
    "tier7_records.json",
    "post_tier6_records.json",
]


def _pick_str(record: dict, *keys: str, default: str = "") -> str:
    for key in keys:
        val = record.get(key)
        if isinstance(val, str) and val.strip():
            return val.strip()
    return default


def _normalize_record(record: dict) -> dict | None:
    scheme_id = _pick_str(record, "id", "scheme_id", "slug")
    if not scheme_id:
        return None
    identity = record.get("identity") if isinstance(record.get("identity"), dict) else {}
    classification = record.get("classification") if isinstance(record.get("classification"), dict) else {}
    dept = record.get("department") if isinstance(record.get("department"), dict) else {}
    juris = record.get("jurisdiction") if isinstance(record.get("jurisdiction"), dict) else {}
    desc = record.get("description") if isinstance(record.get("description"), dict) else {}
    benefits = record.get("benefits") if isinstance(record.get("benefits"), dict) else {}
    app_proc = record.get("application_process") if isinstance(record.get("application_process"), dict) else {}
    verif = record.get("verification") if isinstance(record.get("verification"), dict) else {}

    title_en = _pick_str(identity, "name_en") or _pick_str(record, "title_en", "name_en", "name", "title", default=scheme_id)
    title_ta = _pick_str(identity, "name_ta") or _pick_str(record, "title_ta", "name_ta")
    department_en = _pick_str(dept, "department", "ministry") or _pick_str(record, "department_en", "department", "nodal_department")
    department_ta = _pick_str(record, "department_ta") or department_en
    jurisdiction = (_pick_str(juris, "level") or _pick_str(record, "jurisdiction", "level", default="tamil_nadu")).lower()
    if "central" in jurisdiction or "india" in jurisdiction:
        jurisdiction = "central"
    else:
        jurisdiction = "tamil_nadu"
    category = (_pick_str(classification, "category") or _pick_str(record, "category", "sector", default="other")).lower()
    description_en = _pick_str(desc, "en") or _pick_str(identity, "description_en") or _pick_str(record, "description_en", "description", "summary_en", "overview")
    description_ta = _pick_str(desc, "ta") or _pick_str(record, "description_ta", "summary_ta")
    benefits_en = _pick_str(benefits, "summary_en") or _pick_str(record, "benefits_summary_en", "benefits_en", "benefits")
    benefits_ta = _pick_str(benefits, "summary_ta") or _pick_str(record, "benefits_summary_ta", "benefits_ta")
    urls = app_proc.get("official_urls") if isinstance(app_proc.get("official_urls"), list) else []
    official_url = (urls[0] if urls and isinstance(urls[0], str) else "") or _pick_str(record, "official_url", "application_url", "portal_url")
    verification_status = (_pick_str(verif, "status") or _pick_str(record, "verification_status", default="unverified")).lower()
    if verification_status not in {"verified", "unverified", "pending_review"}:
        verification_status = "unverified"

    rules = record.get("eligibility_criteria") or record.get("rules") or []
    documents = record.get("required_documents") or record.get("documents") or []
    steps = app_proc.get("steps_en") or record.get("application_steps") or record.get("steps") or []

    elig_obj = record.get("eligibility") if isinstance(record.get("eligibility"), dict) else {}
    raw_criteria = elig_obj.get("criteria") if isinstance(elig_obj.get("criteria"), list) else []
    catalogue_criteria: list[dict] = []
    for c in raw_criteria:
        if isinstance(c, dict) and c.get("requirement_en"):
            catalogue_criteria.append({
                "criterion": str(c.get("criterion") or ""),
                "requirement_en": str(c.get("requirement_en") or ""),
                "requirement_ta": str(c.get("requirement_ta") or c.get("requirement_en") or ""),
                "mandatory": bool(c.get("mandatory", True)),
            })
    if not catalogue_criteria and isinstance(elig_obj.get("summary_en"), str) and elig_obj["summary_en"].strip():
        catalogue_criteria.append({
            "criterion": "Eligibility",
            "requirement_en": elig_obj["summary_en"].strip(),
            "requirement_ta": str(elig_obj.get("summary_ta") or elig_obj["summary_en"]).strip(),
            "mandatory": True,
        })

    excl_obj = record.get("exclusions") if isinstance(record.get("exclusions"), dict) else {}
    raw_excl = excl_obj.get("items") if isinstance(excl_obj.get("items"), list) else []
    exclusions = [str(e.get("exclusion_en") or "").strip() for e in raw_excl if isinstance(e, dict) and e.get("exclusion_en")]

    return {
        "id": scheme_id[:120],
        "title_en": title_en[:300],
        "title_ta": title_ta[:300],
        "department_en": department_en[:250],
        "department_ta": department_ta[:250],
        "jurisdiction": jurisdiction[:40],
        "category": category[:80],
        "description_en": description_en,
        "description_ta": description_ta,
        "benefits_summary_en": benefits_en,
        "benefits_summary_ta": benefits_ta,
        "official_url": official_url[:500],
        "verification_status": verification_status,
        "is_active": True,
        "rules_json": rules if isinstance(rules, list) else [],
        "documents_json": documents if isinstance(documents, list) else [],
        "steps_json": steps if isinstance(steps, list) else [],
        "metadata_json": {
            "source_record_keys": sorted(record.keys()),
            "jurisdiction_level": _pick_str(juris, "level", default="TAMIL_NADU").upper(),
            "eligibility_criteria": catalogue_criteria,
            "exclusions": exclusions,
        },
    }


def seed_all() -> tuple[int, int]:
    inserted = 0
    updated = 0
    seen: set[str] = set()

    with SessionLocal() as db:
        for filename in CATALOG_FILES:
            path = DATA_DIR / filename
            if not path.exists():
                continue
            raw = json.loads(path.read_text(encoding="utf-8"))
            records = raw if isinstance(raw, list) else raw.get("schemes", [])
            for rec in records:
                if not isinstance(rec, dict):
                    continue
                normalized = _normalize_record(rec)
                if not normalized or normalized["id"] in seen:
                    continue
                seen.add(normalized["id"])

                existing = db.get(Scheme, normalized["id"])
                if existing:
                    for k, v in normalized.items():
                        setattr(existing, k, v)
                    updated += 1
                else:
                    db.add(Scheme(**normalized))
                    inserted += 1
        db.commit()
    return inserted, updated


if __name__ == "__main__":
    ins, upd = seed_all()
    print(f"Seeded schemes: inserted={ins}, updated={upd}, total={ins + upd}")
