#!/usr/bin/env python3
"""
Extract portrait photo from PPTX file.
Saves as top-aligned 1:1 crop JPEG.

Usage:
    python scripts/effect_extract_portrait.py <pptx_file> <output_path>
"""

import sys
import io
from pathlib import Path
from pptx import Presentation
from PIL import Image
from config import CONFIG
from effect_error import info


def extract_portrait(pptx_path: str | Path, output_path: str | Path) -> None:
    prs = Presentation(pptx_path)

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

            Path(output_path).parent.mkdir(parents=True, exist_ok=True)
            cropped.convert("RGB").save(output_path, "JPEG", quality=CONFIG.PORTRAIT_QUALITY)
            print(f"OK:{output_path}")
            return

    print("NO_PHOTO")


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python extract_portrait.py <pptx_file> <output_path>")
        sys.exit(1)

    extract_portrait(sys.argv[1], sys.argv[2])
