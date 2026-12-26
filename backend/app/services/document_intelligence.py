import hashlib
import io
from pathlib import Path
from typing import Any

from app.services.doc_classifier import classify_document
from app.services.doc_validators import extract_structured_fields, validate_document_by_type

MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "text/plain",
}

FORBIDDEN_SIGNATURES = (
    b"MZ",        # Windows PE/EXE
    b"\x7fELF",   # Linux ELF
    b"#!",        # Shell script
)


def compute_sha256(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


def validate_file_bytes(filename: str, mime_type: str, content: bytes) -> tuple[bool, str]:
    if not content:
        return False, "Uploaded file is empty."
    if len(content) > MAX_FILE_BYTES:
        return False, "File exceeds maximum allowed size of 10 MB."
    lower_name = filename.lower()
    if lower_name.endswith((".exe", ".bat", ".cmd", ".sh", ".ps1", ".js", ".msi")):
        return False, "Executable or script files are strictly rejected."
    for sig in FORBIDDEN_SIGNATURES:
        if content.startswith(sig):
            return False, "Malicious or executable file signature detected."
    if mime_type not in ALLOWED_MIME_TYPES:
        return False, f"Unsupported MIME type: {mime_type}"
    if mime_type == "application/pdf" and not content.startswith(b"%PDF"):
        return False, "File claims to be PDF but lacks valid %PDF header."
    if mime_type == "image/png" and not content.startswith(b"\x89PNG"):
        return False, "File claims to be PNG but lacks valid PNG header."
    if mime_type == "image/jpeg" and not content.startswith(b"\xff\xd8\xff"):
        return False, "File claims to be JPEG but lacks valid JPEG header."
    return True, "Valid file format."


def _ocr_image_bytes(img_bytes: bytes) -> str:
    try:
        from PIL import Image, ImageFilter, ImageOps
        import pytesseract

        win_tess = Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe")
        if win_tess.exists():
            pytesseract.pytesseract.tesseract_cmd = str(win_tess)

        img = Image.open(io.BytesIO(img_bytes))
        img = ImageOps.exif_transpose(img).convert("L")
        if img.width < 1600:
            scale = 1600 / max(1, img.width)
            img = img.resize((int(img.width * scale), int(img.height * scale)), Image.Resampling.LANCZOS)
        img = ImageOps.autocontrast(img, cutoff=2)
        img = img.filter(ImageFilter.SHARPEN)

        text = ""
        try:
            text = pytesseract.image_to_string(img, lang="eng+tam", config="--psm 6")
        except Exception:
            text = pytesseract.image_to_string(img, lang="eng", config="--psm 6")

        if len(text.strip()) < 25:
            try:
                sparse = pytesseract.image_to_string(img, lang="eng+tam", config="--psm 11")
                if len(sparse.strip()) > len(text.strip()):
                    text = sparse
            except Exception:
                pass
        return text
    except Exception:
        return ""


def check_image_quality(mime_type: str, content: bytes) -> tuple[bool, list[str]]:
    if not mime_type.startswith("image/"):
        return True, []
    notes: list[str] = []
    try:
        from PIL import Image
        img = Image.open(io.BytesIO(content))
        w, h = img.size
        if w < 150 or h < 150:
            notes.append(f"Low resolution image ({w}x{h}px); text may be unreadable.")
    except Exception:
        notes.append("Could not inspect image dimensions.")
    return len(notes) == 0, notes


def extract_text_with_provenance(mime_type: str, content: bytes) -> tuple[str, dict[str, Any]]:
    if mime_type == "application/pdf":
        try:
            import fitz
            doc = fitz.open(stream=content, filetype="pdf")
            pages_text: list[str] = []
            used_ocr = False
            ocr_pages = 0
            for page in doc:
                txt = page.get_text().strip()
                if not txt and ocr_pages < 5:
                    pix = page.get_pixmap(dpi=150)
                    txt = _ocr_image_bytes(pix.tobytes("png")).strip()
                    used_ocr = True
                    ocr_pages += 1
                pages_text.append(txt)
            combined = "\n".join(pages_text)
            if combined.strip():
                return combined, {
                    "engine": "pymupdf+tesseract" if used_ocr else "pymupdf",
                    "page_count": len(doc),
                }
        except Exception:
            pass
        return content.decode("utf-8", errors="ignore"), {"engine": "pdf_raw_fallback", "page_count": 1}

    if mime_type.startswith("image/"):
        ocr_text = _ocr_image_bytes(content)
        return ocr_text, {"engine": "tesseract_eng_tam", "page_count": 1}

    return content.decode("utf-8", errors="ignore"), {"engine": "plain_text", "page_count": 1}


def process_document_pipeline(
    filename: str,
    mime_type: str,
    content: bytes,
    expected_doc_type: str | None,
    profile_data: dict[str, Any] | None,
    is_duplicate: bool,
) -> tuple[str, float, dict[str, Any], dict[str, Any]]:
    quality_ok, quality_notes = check_image_quality(mime_type, content)
    text, provenance = extract_text_with_provenance(mime_type, content)
    classification = classify_document(text, expected_doc_type=expected_doc_type)
    detected_type = classification.get("predicted_type")
    fields = extract_structured_fields(text, detected_type)
    status, confidence, validation = validate_document_by_type(
        detected_type,
        fields,
        profile_data,
        is_duplicate,
        classification,
    )
    if not quality_ok:
        validation["quality_warnings"] = quality_notes
        if status == "verified":
            status = "needs_review"
    validation["provenance"] = provenance
    return status, confidence, fields, validation
