"""
Module: effect_error.py
Type: Effect module
Purpose: Centralized error handling for all Python scripts

Depends on: None
Used by: effect_extract_jd_text.py, effect_extract_portrait.py, effect_convert_pptx_to_images.py
Side effects: Writes to stderr
"""

import sys
import traceback
from datetime import datetime, timezone


FATAL = "FATAL"
ERROR = "ERROR"
WARN = "WARN"
INFO = "INFO"


def log_error(
    severity: str,
    module: str,
    function: str,
    message: str,
    context: str = "",
) -> None:
    entry = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "severity": severity,
        "module": module,
        "function": function,
        "message": message,
        "context": context,
        "stack": traceback.format_exc() if sys.exc_info()[0] else "",
    }
    parts = [f"[{entry['severity']}] {entry['module']}.{entry['function']}: {entry['message']}"]
    if entry["context"]:
        parts.append(f"  context: {entry['context']}")
    if entry["stack"] and entry["stack"] != "NoneType: None\n":
        parts.append(f"  stack: {entry['stack'].strip()}")
    print("\n".join(parts), file=sys.stderr)


def fatal(module: str, function: str, message: str, context: str = "") -> None:
    log_error(FATAL, module, function, message, context)


def error(module: str, function: str, message: str, context: str = "") -> None:
    log_error(ERROR, module, function, message, context)


def warn(module: str, function: str, message: str, context: str = "") -> None:
    log_error(WARN, module, function, message, context)


def info(module: str, function: str, message: str, context: str = "") -> None:
    log_error(INFO, module, function, message, context)
