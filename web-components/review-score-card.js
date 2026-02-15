"use strict";

import thresholds from "../config/score_thresholds.json";

class ReviewScoreCard extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["score", "label", "model", "focus"];
  }

  attributeChangedCallback() {
    this.render();
  }

  getLevel(score) {
    if (score >= thresholds.excellent) return "excellent";
    if (score >= thresholds.good) return "good";
    if (score >= thresholds.fair) return "fair";
    return "low";
  }

  render() {
    const score = parseInt(this.getAttribute("score") || "0", 10);
    const label = this.getAttribute("label") || "";
    const model = this.getAttribute("model") || "";
    const focus = this.getAttribute("focus") || "";
    const level = this.getLevel(score);

    this.innerHTML = `
      <div class="score-card">
        <div class="score-value" data-level="${level}">${score}</div>
        <div class="score-label">${label}</div>
        <div class="score-model">${model}</div>
        <div class="score-focus">${focus}</div>
      </div>
    `;
  }
}

customElements.define("app-review-score-card", ReviewScoreCard);
