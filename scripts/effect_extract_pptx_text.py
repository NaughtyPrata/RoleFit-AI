#!/usr/bin/env python3
"""
Module: effect_extract_pptx_text.py
Type: Effect module
Purpose: Extract text directly from PPTX slides using python-pptx (no images, no AI vision).
         Outputs JSON matching slide_transcriber_output.schema.json for profile_builder compatibility.

Depends on: config.py, effect_error.py, python-pptx
Used by: orchestrator/pptx_text_extractor.js (Node wrapper)
Side effects: Reads PPTX file, writes JSON to stdout

Usage:
    python scripts/effect_extract_pptx_text.py <pptx_file_path>
"""

import json
import sys
from pathlib import Path
from typing import Any

from pptx import Presentation
from effect_error import error


def extract_text_from_slide(slide_num: int, slide) -> dict[str, Any]:
    """
    Extract text blocks from a single slide. Output matches slide_transcriber_output.schema.json.
    """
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


def extract_pptx_text(pptx_path: str | Path) -> list[dict[str, Any]]:
    """
    Extract text from all slides in a PPTX file.
    Returns list of transcription objects compatible with profile_builder.
    """
    pptx_path = Path(pptx_path)
    if not pptx_path.exists():
        raise FileNotFoundError(f"PPTX file not found: {pptx_path}")

    prs = Presentation(pptx_path)
    transcriptions: list[dict[str, Any]] = []

    for idx, slide in enumerate(prs.slides, 1):
        trans = extract_text_from_slide(idx, slide)
        if trans["blocks"]:
            transcriptions.append(trans)

    return transcriptions


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python effect_extract_pptx_text.py <pptx_file>", file=sys.stderr)
        sys.exit(1)

    pptx_file = sys.argv[1]
    try:
        transcriptions = extract_pptx_text(pptx_file)
        print(json.dumps(transcriptions))
    except FileNotFoundError as e:
        error("effect_extract_pptx_text", "main", str(e))
        sys.exit(1)
    except Exception as e:
        error("effect_extract_pptx_text", "main", f"Extraction failed: {e}")
        sys.exit(1)


if __name__ == "__main__":
    main()
