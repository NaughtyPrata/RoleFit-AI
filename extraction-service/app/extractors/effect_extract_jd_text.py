"""
JD PDF Text Extractor
Extracts plain text from a PDF job description using pdfplumber.
"""

import io

import pdfplumber

def extract_text_from_bytes(pdf_bytes: bytes) -> str:
    """Extract text from PDF bytes (for HTTP upload)."""
    pages_text = []
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            text = page.extract_text()
            if text:
                pages_text.append(text.strip())

    return "\n\n".join(pages_text)
