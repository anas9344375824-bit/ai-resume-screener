import re
from pathlib import Path

ALLOWED_EXTENSIONS = {".pdf", ".txt"}


def validate_resume_extension(filename: str) -> str:
    """Validate file extension and return normalized suffix."""
    suffix = Path(filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise ValueError("Unsupported file type. Use .pdf or .txt files.")
    return suffix


def clean_text(text: str) -> str:
    """Normalize text to improve vectorization quality."""
    text = text.lower()
    text = re.sub(r"\s+", " ", text)
    text = re.sub(r"[^a-z0-9+#. ]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip()


def infer_candidate_name(filename: str, resume_text: str) -> str:
    """Infer candidate name from resume text first line, fallback to filename."""
    lines = [line.strip() for line in resume_text.splitlines() if line.strip()]
    if lines:
        first_line = lines[0]
        if first_line.lower().startswith("name:"):
            extracted = first_line.split(":", 1)[1].strip()
            if extracted:
                return extracted

    stem = Path(filename).stem.replace("_", " ").replace("-", " ").strip()
    return stem.title() if stem else "Unknown Candidate"