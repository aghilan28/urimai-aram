from dataclasses import dataclass, field


@dataclass(frozen=True)
class DocumentSpec:
    doc_type: str
    display_name_en: str
    display_name_ta: str
    family: str
    has_expiry: bool
    signals: tuple[str, ...]
    regex_signals: tuple[str, ...] = ()
    established_facts: tuple[str, ...] = ()


DOCUMENT_REGISTRY: dict[str, DocumentSpec] = {
    "aadhaar": DocumentSpec(
        doc_type="aadhaar",
        display_name_en="Aadhaar Card",
        display_name_ta="ஆதார் அட்டை",
        family="identity",
        has_expiry=False,
        signals=("aadhaar", "aadhar", "uidai", "unique identification", "government of india", "enrolment", "ஆதார்", "your aadhaar no"),
        regex_signals=(r"\b\d{4}\s?\d{4}\s?\d{4}\b",),
        established_facts=("applicant.name", "applicant.date_of_birth", "applicant.age", "applicant.gender", "applicant.address"),
    ),
    "pan_card": DocumentSpec(
        doc_type="pan_card",
        display_name_en="PAN Card",
        display_name_ta="பான் அட்டை",
        family="identity",
        has_expiry=False,
        signals=("permanent account number", "permanent account", "income tax department", "income tax", "pan card", "father's name", "நிரந்தர கணக்கு எண்"),
        regex_signals=(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b",),
        established_facts=("applicant.name", "applicant.pan_number"),
    ),
    "driving_license": DocumentSpec(
        doc_type="driving_license",
        display_name_en="Driving Licence",
        display_name_ta="ஓட்டுநர் உரிமம்",
        family="identity",
        has_expiry=True,
        signals=("driving licence", "driving license", "dl no", "transport", "ஓட்டுநர் உரிமம்"),
        regex_signals=(r"\b[A-Z]{2}\d{2}\s?\d{11}\b",),
        established_facts=("applicant.name", "applicant.date_of_birth", "applicant.driving_license_valid"),
    ),
    "passport": DocumentSpec(
        doc_type="passport",
        display_name_en="Passport",
        display_name_ta="கடவுச்சீட்டு",
        family="identity",
        has_expiry=True,
        signals=("passport", "republic of india", "passport no"),
        established_facts=("applicant.name", "applicant.date_of_birth", "applicant.nationality"),
    ),
    "voter_id": DocumentSpec(
        doc_type="voter_id",
        display_name_en="Voter ID (EPIC)",
        display_name_ta="வாக்காளர் அடையாள அட்டை",
        family="identity",
        has_expiry=False,
        signals=("election commission", "elector", "epic", "voter id", "வாக்காளர்"),
        established_facts=("applicant.name", "applicant.age", "applicant.address"),
    ),
    "ration_card": DocumentSpec(
        doc_type="ration_card",
        display_name_en="Ration Card",
        display_name_ta="குடும்ப அட்டை",
        family="household",
        has_expiry=False,
        signals=("ration card", "family card", "smart card", "civil supplies", "குடும்ப அட்டை"),
        established_facts=("household.members", "applicant.address", "household.card_type"),
    ),
    "nativity_certificate": DocumentSpec(
        doc_type="nativity_certificate",
        display_name_en="Nativity / Residence Certificate",
        display_name_ta="இருப்பிடச் சான்றிதழ்",
        family="residence",
        has_expiry=False,
        signals=("nativity certificate", "residence certificate", "domicile", "இருப்பிடச் சான்றிதழ்", "பிறப்பிடச் சான்றிதழ்"),
        established_facts=("applicant.residence.state", "applicant.residence.district", "applicant.nativity"),
    ),
    "income_certificate": DocumentSpec(
        doc_type="income_certificate",
        display_name_en="Income Certificate",
        display_name_ta="வருமானச் சான்றிதழ்",
        family="income",
        has_expiry=True,
        signals=("income certificate", "annual income", "tahsildar", "revenue department", "வருமானச் சான்றிதழ்"),
        established_facts=("applicant.annual_income", "household.annual_income", "income.financial_year"),
    ),
    "community_certificate": DocumentSpec(
        doc_type="community_certificate",
        display_name_en="Community Certificate",
        display_name_ta="சாதிச் சான்றிதழ்",
        family="community",
        has_expiry=False,
        signals=("community certificate", "caste certificate", "scheduled caste", "backward class", "சாதிச் சான்றிதழ்"),
        established_facts=("applicant.community.category",),
    ),
    "birth_certificate": DocumentSpec(
        doc_type="birth_certificate",
        display_name_en="Birth Certificate",
        display_name_ta="பிறப்புச் சான்றிதழ்",
        family="family",
        has_expiry=False,
        signals=("birth certificate", "registration of births", "பிறப்புச் சான்றிதழ்"),
        established_facts=("applicant.name", "applicant.date_of_birth", "applicant.age"),
    ),
    "disability_certificate": DocumentSpec(
        doc_type="disability_certificate",
        display_name_en="Disability Certificate / UDID",
        display_name_ta="மாற்றுத்திறனாளி சான்றிதழ்",
        family="medical",
        has_expiry=True,
        signals=("disability certificate", "udid", "percentage of disability", "மாற்றுத்திறனாளி"),
        established_facts=("applicant.disability.percentage", "applicant.disability.category"),
    ),
    "land_patta": DocumentSpec(
        doc_type="land_patta",
        display_name_en="Patta / Chitta / Land Record",
        display_name_ta="பட்டா / சிட்டா",
        family="agriculture",
        has_expiry=False,
        signals=("patta", "chitta", "adangal", "survey no", "பட்டா", "சிட்டா", "அடங்கல்"),
        established_facts=("agriculture.land_extent", "agriculture.ownership_type"),
    ),
    "bank_passbook": DocumentSpec(
        doc_type="bank_passbook",
        display_name_en="Bank Passbook / Statement",
        display_name_ta="வங்கி கணக்குப் புத்தகம்",
        family="financial",
        has_expiry=False,
        signals=("passbook", "ifsc", "account no", "bank statement", "வங்கி"),
        established_facts=("applicant.bank_account",),
    ),
    "education_certificate": DocumentSpec(
        doc_type="education_certificate",
        display_name_en="Education / Marksheet / Bonafide",
        display_name_ta="கல்விச் சான்றிதழ்",
        family="education",
        has_expiry=False,
        signals=("sslc", "hsc", "bonafide", "transfer certificate", "marksheet", "degree", "கல்வி"),
        established_facts=("education.highest_qualification", "education.is_enrolled"),
    ),
}


def get_doc_spec(doc_type: str) -> DocumentSpec | None:
    return DOCUMENT_REGISTRY.get(doc_type.lower().strip())
