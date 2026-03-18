"use strict";

/**
 * Centralized client state. Replaces scattered sessionStorage access.
 */

const CV_REVIEW_SCORES_KEY = "cv_review_scores";

function getVariantScoresKey(variantId) {
  return `cv_review_scores_${variantId}`;
}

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
 * Scores for a specific variant (persists across back-navigation to avoid API re-calls).
 * @param {string} variantId
 * @returns {unknown|null}
 */
function getCvReviewScoresForVariant(variantId) {
  if (!variantId) return null;
  try {
    const raw = sessionStorage.getItem(getVariantScoresKey(variantId));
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

/**
 * @param {string} variantId
 * @param {unknown} scores
 */
function setCvReviewScoresForVariant(variantId, scores) {
  if (!variantId) return;
  sessionStorage.setItem(
    getVariantScoresKey(variantId),
    JSON.stringify(scores)
  );
}

function clearCvReviewScores() {
  sessionStorage.removeItem(CV_REVIEW_SCORES_KEY);
}

export {
  getCvReviewScores,
  getCvReviewScoresForVariant,
  setCvReviewScores,
  setCvReviewScoresForVariant,
  clearCvReviewScores,
};
