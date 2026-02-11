"use strict";

import "../web-components/landing-nav.js";
import "../web-components/landing-footer.js";
import "../web-components/review-score-card.js";
import "../web-components/review-content.js";
import "../web-components/review-feedback.js";
import { dummyScores, dummyRewrite } from "./dummy_review_data.js";

document.addEventListener("DOMContentLoaded", () => {
  const scoresContainer = document.getElementById("review-scores");
  dummyScores.forEach((s) => {
    const card = document.createElement("review-score-card");
    card.setAttribute("score", s.score);
    card.setAttribute("label", s.label);
    card.setAttribute("model", s.model);
    card.setAttribute("focus", s.focus);
    scoresContainer.appendChild(card);
  });

  const content = document.getElementById("review-content");
  content.setData(dummyRewrite);
});
