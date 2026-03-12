"""
Extraction Microservice
HTTP API for document extraction (JD PDF, PPTX text, portrait).
"""

import base64

from fastapi import FastAPI, File, HTTPException, UploadFile

from app.config import CONFIG
from app.schemas import (
    Docx24014Response,
    JdResponse,
    PortraitResult,
    PptxFullResponse,
    PptxTextResponse,
)
from app.services import (
    extract_docx_24014,
    extract_jd,
    extract_portrait,
    extract_pptx_full,
    extract_pptx_text,
)

app = FastAPI(
    title="Extraction Service",
    description="Document extraction for CV Generator (JD PDF, PPTX text/portrait, DOCX 24014)",
    version="0.2.0",
)


async def _read_and_validate(file: UploadFile, allowed: set[str]) -> bytes:
    """Read file, validate type and size."""
    if not file.filename:
        raise HTTPException(400, "Filename required")
    ext = "." + file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in allowed:
        raise HTTPException(400, f"File type not allowed. Expected: {', '.join(sorted(allowed))}")

    content = await file.read()
    if not content:
        raise HTTPException(400, "Empty file")
    if len(content) > CONFIG.MAX_UPLOAD_BYTES:
        raise HTTPException(400, f"File too large (max {CONFIG.MAX_UPLOAD_BYTES // (1024*1024)}MB)")

    return content


@app.get("/health")
async def health():
    """Health check for orchestration and load balancers."""
    return {"ok": True, "service": "extraction"}


@app.post("/extract/jd", response_model=JdResponse)
async def extract_jd_endpoint(file: UploadFile = File(...)):
    """Extract plain text from a PDF job description."""
    content = await _read_and_validate(file, {".pdf"})

    try:
        text = await extract_jd(content)
    except Exception as e:
        raise HTTPException(500, f"JD extraction failed: {str(e)}")

    if not text.strip():
        raise HTTPException(400, "No text extracted from PDF")

    return JdResponse(text=text)


@app.post("/extract/pptx-text", response_model=PptxTextResponse)
async def extract_pptx_text_endpoint(file: UploadFile = File(...)):
    """Extract text from PPTX slides. Returns transcriptions in profile_builder format."""
    content = await _read_and_validate(file, {".pptx"})

    try:
        transcriptions = await extract_pptx_text(content)
    except Exception as e:
        raise HTTPException(500, f"PPTX text extraction failed: {str(e)}")

    return PptxTextResponse(transcriptions=transcriptions)


@app.post("/extract/portrait", response_model=PortraitResult)
async def extract_portrait_endpoint(file: UploadFile = File(...)):
    """Extract portrait photo from PPTX (first suitable image)."""
    content = await _read_and_validate(file, {".pptx"})

    try:
        image_bytes = await extract_portrait(content)
    except Exception as e:
        raise HTTPException(500, f"Portrait extraction failed: {str(e)}")

    if image_bytes is None:
        return PortraitResult(found=False, image_base64=None)

    return PortraitResult(
        found=True,
        image_base64=base64.b64encode(image_bytes).decode("ascii"),
    )


@app.post("/extract/pptx-full", response_model=PptxFullResponse)
async def extract_pptx_full_endpoint(file: UploadFile = File(...)):
    """
    Extract text and portrait from PPTX in a single parse.
    Use this when both are needed to avoid loading the file twice.
    """
    content = await _read_and_validate(file, {".pptx"})

    try:
        transcriptions, portrait_bytes = await extract_pptx_full(content)
    except Exception as e:
        raise HTTPException(500, f"PPTX extraction failed: {str(e)}")

    portrait = PortraitResult(
        found=portrait_bytes is not None,
        image_base64=base64.b64encode(portrait_bytes).decode("ascii") if portrait_bytes else None,
    )

    return PptxFullResponse(transcriptions=transcriptions, portrait=portrait)


@app.post("/extract/docx-24014", response_model=Docx24014Response)
async def extract_docx_24014_endpoint(file: UploadFile = File(...)):
    """Extract GovTech 24014 sections from DOCX."""
    content = await _read_and_validate(file, {".docx"})

    try:
        data = await extract_docx_24014(content)
    except Exception as e:
        raise HTTPException(500, f"DOCX extraction failed: {str(e)}")

    return Docx24014Response(data=data)
