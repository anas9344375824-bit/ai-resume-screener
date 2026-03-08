from io import BytesIO

from fastapi import UploadFile
from pypdf import PdfReader

from .utils import validate_resume_extension


def _extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from all pages in a PDF."""
    reader = PdfReader(BytesIO(file_bytes))
    pages_text = []
    for page in reader.pages:
        pages_text.append(page.extract_text() or "")
    return "\n".join(pages_text)


def _extract_text_from_txt(file_bytes: bytes) -> str:
    """Extract text from a text file with UTF-8 fallback strategy."""
    try:
        return file_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return file_bytes.decode("latin-1", errors="ignore")


async def parse_resume_file(file: UploadFile) -> str:
    """Parse uploaded resume and return plain text."""
    extension = validate_resume_extension(file.filename or "")
    file_bytes = await file.read()

    if not file_bytes:
        raise ValueError("Uploaded file is empty.")

    if extension == ".pdf":
        text = _extract_text_from_pdf(file_bytes)
    else:
        text = _extract_text_from_txt(file_bytes)

    normalized = text.strip()
    if not normalized:
        raise ValueError("No readable text found in uploaded resume.")

    return normalized