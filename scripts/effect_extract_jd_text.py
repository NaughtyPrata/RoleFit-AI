#!/usr/bin/env python3
"""
JD PDF Text Extractor
Extracts plain text from a PDF job description using pdfplumber.

Usage:
    python scripts/effect_extract_jd_text.py <pdf_file_path> [output_file_path]

If output_file_path is omitted, prints to stdout.
"""

import sys
from pathlib import Path
import pdfplumber
from effect_error import error, info


def extract_text_from_pdf(pdf_path: str | Path) -> str:
    pdf_path = Path(pdf_path)

    if not pdf_path.exists():
        error("effect_extract_jd_text", "extract_text_from_pdf", "File not found", str(pdf_path))
        sys.exit(1)

    pages_text = []

    with pdfplumber.open(pdf_path) as pdf:
        for i, page in enumerate(pdf.pages, 1):
            text = page.extract_text()
            if text:
                pages_text.append(text.strip())

    return "\n\n".join(pages_text)


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python extract_jd_text.py <pdf_file> [output_file]", file=sys.stderr)
        sys.exit(1)

    pdf_file = sys.argv[1]
    text = extract_text_from_pdf(pdf_file)

    if len(sys.argv) >= 3:
        output_path = Path(sys.argv[2])
        output_path.parent.mkdir(parents=True, exist_ok=True)
        output_path.write_text(text, encoding="utf-8")
        print(f"Extracted {len(text)} chars to {output_path}")
    else:
        print(text)


if __name__ == "__main__":
    main()
