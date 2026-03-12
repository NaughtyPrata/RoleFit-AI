"""
Module: config
Purpose: Centralized configuration for extraction microservice
"""

import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Config:
    PORTRAIT_QUALITY: int = 95
    PORTRAIT_MIN_SIZE: int = 50
    MAX_UPLOAD_BYTES: int = 50 * 1024 * 1024  # 50MB


CONFIG = Config()
