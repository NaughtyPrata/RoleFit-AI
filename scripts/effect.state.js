"use strict";

/**
 * Centralized client state. Replaces scattered sessionStorage access.
 */

const CV_REVIEW_SCORES_KEY = "cv_review_scores";

/**
 * @returns {unknown|null}
 */
function getCvReviewScores() {
  try {
    const raw = sessionStorage.getItem(CV_REVIEW_SCORES_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} scores
 */
function setCvReviewScores(scores) {
  sessionStorage.setItem(CV_REVIEW_SCORES_KEY, JSON.stringify(scores));
}

function clearCvReviewScores() {
  sessionStorage.removeItem(CV_REVIEW_SCORES_KEY);
}

export { getCvReviewScores, setCvReviewScores, clearCvReviewScores };
