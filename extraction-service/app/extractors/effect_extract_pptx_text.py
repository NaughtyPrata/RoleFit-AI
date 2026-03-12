"""
PPTX Text Extractor
Extracts text directly from PPTX slides using python-pptx.
Output matches slide_transcriber_output.schema.json for profile_builder compatibility.
"""

import io
from typing import Any

from pptx import Presentation


def extract_text_from_slide(slide_num: int, slide) -> dict[str, Any]:
    """Extract text blocks from a single slide."""
    blocks: list[dict[str, Any]] = []
    block_idx = 0

    for shape in slide.shapes:
        if not shape.has_text_frame:
            continue

        for paragraph in shape.text_frame.paragraphs:
            text = paragraph.text.strip()
            if not text:
                continue

            block_id = f"s{slide_num}_b{block_idx}"
            blocks.append(
                {
                    "id": block_id,
                    "type": "other",
                    "text": text,
                    "confidence": "high",
                }
            )
            block_idx += 1

    return {
        "slide_number": slide_num,
        "blocks": blocks,
        "notes": [],
    }


def extract_pptx_text_from_bytes(pptx_bytes: bytes) -> list[dict[str, Any]]:
    """Extract text from PPTX bytes (for HTTP upload)."""
    prs = Presentation(io.BytesIO(pptx_bytes))
    transcriptions: list[dict[str, Any]] = []

    for idx, slide in enumerate(prs.slides, 1):
        trans = extract_text_from_slide(idx, slide)
        if trans["blocks"]:
            transcriptions.append(trans)

    return transcriptions
