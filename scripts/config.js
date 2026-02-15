"use strict";

/**
 * Centralized configuration. No magic numbers or strings elsewhere.
 */

const API_BASE = "/api";
const POLL_INTERVAL_MS = 2000;
const POLL_MAX_ATTEMPTS = 120;
const CV_WIDTH = 1280;
const CV_HEIGHT = 720;

export { API_BASE, POLL_INTERVAL_MS, POLL_MAX_ATTEMPTS, CV_WIDTH, CV_HEIGHT };
