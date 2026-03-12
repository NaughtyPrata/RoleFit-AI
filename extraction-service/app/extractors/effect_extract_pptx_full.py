"""
Combined PPTX extractor: text + portrait in a single parse.
Avoids loading the file twice when both are needed.
"""

import io
from typing import Any

from pptx import Presentation

from app.extractors.effect_extract_pptx_text import extract_text_from_slide
from app.extractors.effect_extract_portrait import extract_portrait_from_presentation


def extract_pptx_full_from_bytes(pptx_bytes: bytes) -> tuple[list[dict[str, Any]], bytes | None]:
    """
    Extract text transcriptions and portrait from PPTX in one parse.
    Returns (transcriptions, portrait_bytes).
    """
    prs = Presentation(io.BytesIO(pptx_bytes))
    transcriptions: list[dict[str, Any]] = []

    for idx, slide in enumerate(prs.slides, 1):
        trans = extract_text_from_slide(idx, slide)
        if trans["blocks"]:
            transcriptions.append(trans)

    portrait = extract_portrait_from_presentation(prs)
    return transcriptions, portrait
