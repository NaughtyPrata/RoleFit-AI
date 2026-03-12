"""
Service layer: runs CPU-bound extraction in thread pool to avoid blocking the event loop.
"""

import asyncio
from typing import Any

from app.extractors.effect_extract_jd_text import extract_text_from_bytes as _extract_jd
from app.extractors.effect_extract_docx_24014 import extract_docx_24014_from_bytes
from app.extractors.effect_extract_pptx_full import extract_pptx_full_from_bytes
from app.extractors.effect_extract_pptx_text import extract_pptx_text_from_bytes
from app.extractors.effect_extract_portrait import extract_portrait_to_bytes


async def run_sync(fn, *args, **kwargs):
    """Run sync CPU-bound function in thread pool."""
    return await asyncio.to_thread(fn, *args, **kwargs)


async def extract_jd(content: bytes) -> str:
    return await run_sync(_extract_jd, content)


async def extract_pptx_text(content: bytes) -> list[dict[str, Any]]:
    return await run_sync(extract_pptx_text_from_bytes, content)


async def extract_portrait(content: bytes) -> bytes | None:
    return await run_sync(extract_portrait_to_bytes, content)


async def extract_pptx_full(content: bytes) -> tuple[list[dict[str, Any]], bytes | None]:
    """Extract both text and portrait from PPTX in a single parse."""
    return await run_sync(extract_pptx_full_from_bytes, content)


async def extract_docx_24014(content: bytes) -> dict[str, Any]:
    """Extract GovTech 24014 structured sections from DOCX."""
    return await run_sync(extract_docx_24014_from_bytes, content)
