"""
Response schemas for extraction API.
"""

from typing import Any

from pydantic import BaseModel, Field


class JdResponse(BaseModel):
    text: str = Field(..., description="Extracted plain text from PDF")


class PortraitResult(BaseModel):
    found: bool = Field(..., description="Whether a portrait was found")
    image_base64: str | None = Field(None, description="Base64-encoded JPEG if found")


class PptxTextResponse(BaseModel):
    transcriptions: list[dict[str, Any]] = Field(
        ..., description="Slide transcriptions in profile_builder format"
    )


class PptxFullResponse(BaseModel):
    transcriptions: list[dict[str, Any]] = Field(
        ..., description="Slide transcriptions in profile_builder format"
    )
    portrait: PortraitResult = Field(..., description="Portrait extraction result")


class Docx24014Response(BaseModel):
    data: dict[str, Any] = Field(
        ..., description="Structured GovTech 24014 fields extracted from DOCX"
    )
