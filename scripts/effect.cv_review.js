/**
 * effect.cv_review
 * Loads variant data and review scores, handles regeneration and accept actions.
 */
"use strict";

import { log, showUserError } from "./effect.error.js";
import { API_BASE } from "./config.js";
import {
  getCvReviewScores,
  getCvReviewScoresForVariant,
  setCvReviewScoresForVariant,
  clearCvReviewScores,
} from "./effect.state.js";
import "../web-components/landing-nav.js";
import "../web-components/landing-footer.js";
import "../web-components/review-score-card.js";
import "../web-components/review-content.js";
import "../web-components/review-feedback.js";
import { dummyRewrite } from "./pure.dummy_review_data.js";

function getVariantId() {
  const params = new URLSearchParams(window.location.search);
  return params.get("variant_id");
}

function renderScores(scores) {
  const scoresContainer = document.getElementById("review-scores");
  scoresContainer.innerHTML = "";
  scores.forEach((s) => {
    const card = document.createElement("app-review-score-card");
    card.setAttribute("score", s.score);
    card.setAttribute("label", s.label);
    card.setAttribute("model", s.model);
    card.setAttribute("focus", s.focus);
    scoresContainer.appendChild(card);
  });
}

function renderScoresLoading() {
  const scoresContainer = document.getElementById("review-scores");
  scoresContainer.innerHTML = "";
  ["Relevance", "Narrative", "Accuracy"].forEach((label) => {
    const card = document.createElement("app-review-score-card");
    card.setAttribute("score", "...");
    card.setAttribute("label", label);
    card.setAttribute("model", "Judging...");
    card.setAttribute("focus", "");
    scoresContainer.appendChild(card);
  });
}

async function loadVariant(variantId) {
  try {
    const res = await fetch(`${API_BASE}/result?variant_id=${variantId}`);
    const data = await res.json();
    if (
      data.ok &&
      data.variant_json &&
      Object.keys(data.variant_json).length > 0
    ) {
      return data.variant_json;
    }
  } catch (err) {
    log("effect.cv_review", "Failed to load variant", err);
  }
  return null;
}

async function loadReviewScores(variantId) {
  try {
    const res = await fetch(`${API_BASE}/review?variant_id=${variantId}`);
    const data = await res.json();
    if (data.ok && data.scores) {
      return data.scores;
    }
  } catch (err) {
    log("effect.cv_review", "Failed to load review scores", err);
  }
  return null;
}

document.addEventListener("DOMContentLoaded", async () => {
  const variantId = getVariantId();
  const content = document.getElementById("review-content");
  let currentVariantJson = null;

  const pipelineScores = getCvReviewScores();
  const variantScores = getCvReviewScoresForVariant(variantId);
  const cachedScores = variantScores || pipelineScores;

  if (cachedScores) {
    renderScores(cachedScores);
    if (pipelineScores && variantId) {
      setCvReviewScoresForVariant(variantId, pipelineScores);
    }
    clearCvReviewScores();
  } else {
    renderScoresLoading();
  }

  if (variantId) {
    const variantJson = await loadVariant(variantId);
    currentVariantJson = variantJson;
    if (variantJson) {
      content.setData(variantJson);
    } else {
      content.setData(dummyRewrite);
    }

    if (!cachedScores) {
      const scores = await loadReviewScores(variantId);
      if (scores) {
        renderScores(scores);
        setCvReviewScoresForVariant(variantId, scores);
      }
    }
  } else {
    content.setData(dummyRewrite);
  }

  document.addEventListener("regenerate", async (e) => {
    if (!variantId) return;
    const feedback = e.detail?.feedback || "";
    const btn = document.querySelector(".btn-regenerate");
    const btnAccept = document.querySelector(".btn-accept");
    const input = document.querySelector(".feedback-input");
    const is24014 = currentVariantJson?.format === "24014";
    const regenUrl = is24014
      ? `${API_BASE}/regenerate/24014`
      : `${API_BASE}/regenerate`;
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Regenerating...";
    }
    if (btnAccept) btnAccept.disabled = true;
    if (input) input.disabled = true;

    try {
      const res = await fetch(regenUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variant_id: variantId, feedback }),
      });
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        if (res.status === 502 || res.status === 504 || text.startsWith("<")) {
          throw new Error(
            "Regeneration timed out. The AI may be slow—please try again. " +
              "If this persists, ask your admin to increase the proxy timeout.",
          );
        }
        throw parseErr;
      }
      if (res.ok && data.ok && data.variant_json) {
        currentVariantJson = data.variant_json;
        content.setData(data.variant_json);
        if (input) input.value = "";
        renderScoresLoading();
        const scores = await loadReviewScores(variantId);
        if (scores) {
          renderScores(scores);
          setCvReviewScoresForVariant(variantId, scores);
        }
      }
    } catch (err) {
      log("effect.cv_review", "Regenerate failed", err);
      showUserError(
        "Regeneration failed: " +
          (err instanceof Error ? err.message : String(err)),
      );
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/><path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14"/></svg> Regenerate`;
      }
      if (btnAccept) btnAccept.disabled = false;
      if (input) input.disabled = false;
    }
  });

  document.addEventListener("accept", () => {
    if (variantId) {
      const href =
        currentVariantJson?.format === "24014"
          ? `/cv-output-24014.html?variant_id=${variantId}`
          : `/cv-output.html?variant_id=${variantId}`;
      window.location.href = href;
    }
  });
});
