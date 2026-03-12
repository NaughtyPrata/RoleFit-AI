"""
Portrait Extractor
Extracts portrait photo from PPTX file. Returns top-aligned 1:1 crop JPEG.
"""

import io
from typing import TYPE_CHECKING

from PIL import Image
from pptx import Presentation

from app.config import CONFIG

if TYPE_CHECKING:
    from pptx.presentation import Presentation as PresentationType


def extract_portrait_from_presentation(prs: "PresentationType") -> bytes | None:
    """
    Extract portrait from an already-loaded Presentation.
    Returns JPEG bytes if found, None otherwise. Use for combined extraction.
    """
    for slide in prs.slides:
        for shape in slide.shapes:
            try:
                img = shape.image
            except (AttributeError, KeyError, TypeError):
                continue

            blob = img.blob
            pil_img = Image.open(io.BytesIO(blob))
            w, h = pil_img.size

            if w < CONFIG.PORTRAIT_MIN_SIZE or h < CONFIG.PORTRAIT_MIN_SIZE:
                continue

            side = min(w, h)
            cropped = pil_img.crop((0, 0, side, side))

            buffer = io.BytesIO()
            cropped.convert("RGB").save(buffer, "JPEG", quality=CONFIG.PORTRAIT_QUALITY)
            return buffer.getvalue()

    return None


def extract_portrait_to_bytes(pptx_bytes: bytes) -> bytes | None:
    """
    Extract portrait from PPTX bytes (for HTTP upload).
    Returns JPEG bytes if portrait found, None otherwise.
    """
    prs = Presentation(io.BytesIO(pptx_bytes))
    return extract_portrait_from_presentation(prs)
