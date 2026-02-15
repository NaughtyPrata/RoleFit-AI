"""
Module: config.py
Type: Config
Purpose: Centralized configuration for all Python scripts

Depends on: None
Used by: effect_extract_jd_text.py, effect_extract_portrait.py, effect_convert_pptx_to_images.py
Side effects: Reads environment variables
"""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Config:
    SOFFICE_TIMEOUT: int = 90
    PDF_DPI: int = 100
    JPEG_QUALITY: int = 70
    MAX_IMAGE_WIDTH: int = 1024
    PORTRAIT_QUALITY: int = 95
    PORTRAIT_MIN_SIZE: int = 50
    PPTX_TIMEOUT: int = 120
    JD_TIMEOUT: int = 30
    PORTRAIT_TIMEOUT: int = 15


CONFIG = Config()
