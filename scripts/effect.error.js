"use strict";

/**
 * Centralized error handling. All errors flow through this module.
 * Severity: FATAL, ERROR, WARN, INFO
 */

const SEVERITY = Object.freeze({
  FATAL: "FATAL",
  ERROR: "ERROR",
  WARN: "WARN",
  INFO: "INFO",
});

/**
 * @param {string} module - Module name
 * @param {string} message - Error message
 * @param {Error|unknown} [err] - Optional error object
 * @param {'FATAL'|'ERROR'|'WARN'|'INFO'} [severity] - Severity level
 */
function log(module, message, err = null, severity = SEVERITY.ERROR) {
  const entry = {
    timestamp: new Date().toISOString(),
    severity,
    module,
    message,
    stack: err instanceof Error ? err.stack : undefined,
  };
  if (severity === SEVERITY.FATAL || severity === SEVERITY.ERROR) {
    console.error("[effect.error]", JSON.stringify(entry));
  } else {
    console.warn("[effect.error]", JSON.stringify(entry));
  }
}

/**
 * Show a user-facing error message (replaces raw alert for errors).
 * @param {string} message - User-visible message
 */
function showUserError(message) {
  alert(message);
}

export { log, showUserError, SEVERITY };
