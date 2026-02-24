/**
 * server/error
 * Centralized error and logging for the API server. All server output flows here.
 * Severity: FATAL, ERROR, WARN, INFO
 */
"use strict";

const SEVERITY = Object.freeze({
  FATAL: "FATAL",
  ERROR: "ERROR",
  WARN: "WARN",
  INFO: "INFO",
});

/**
 * @param {string} route - Route or context (e.g. "pipeline", "export/word")
 * @param {string} message - Log message
 * @param {Error|unknown} [err] - Optional error object
 * @param {'FATAL'|'ERROR'|'WARN'|'INFO'} [severity] - Severity level
 */
function log(route, message, err = null, severity = SEVERITY.ERROR) {
  const entry = {
    timestamp: new Date().toISOString(),
    severity,
    route,
    message,
    stack: err instanceof Error ? err.stack : undefined,
  };
  if (severity === SEVERITY.FATAL || severity === SEVERITY.ERROR) {
    console.error("[server]", JSON.stringify(entry));
  } else if (severity === SEVERITY.WARN) {
    console.warn("[server]", JSON.stringify(entry));
  } else {
    console.log("[server]", JSON.stringify(entry));
  }
}

export { log, SEVERITY };
