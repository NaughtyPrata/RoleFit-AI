"use strict";

import { play as playMusic, stop as stopMusic } from "../scripts/midi_player.js";

const PIPELINE_STEPS = [
  { key: "extraction", label: "Extracting CV data" },
  { key: "jd_parse", label: "Parsing job description" },
  { key: "tailoring", label: "Creating fit plan" },
  { key: "rewriting", label: "Rewriting CV content" },
  { key: "judging", label: "AI judges reviewing CV" },
];

class LoadingOverlay extends HTMLElement {
  connectedCallback() {
    this._steps = PIPELINE_STEPS.map((s) => ({ ...s, status: "pending" }));
    this.render();
  }

  show() {
    this.style.display = "flex";
    this._steps.forEach((s) => (s.status = "pending"));
    this._updateSteps();
    playMusic().catch(() => {});
  }

  hide() {
    this.style.display = "none";
    stopMusic();
  }

  setStep(key) {
    let found = false;
    this._steps.forEach((s) => {
      if (s.key === key) {
        s.status = "active";
        found = true;
      } else if (!found) {
        s.status = "done";
      }
    });
    this._updateSteps();
  }

  setComplete() {
    this._steps.forEach((s) => (s.status = "done"));
    this._updateSteps();
    const msg = this.querySelector(".loading-message");
    if (msg) msg.textContent = "Redirecting...";
    stopMusic();
  }

  setError(message) {
    const msg = this.querySelector(".loading-message");
    if (msg) {
      msg.textContent = message || "Something went wrong";
      msg.classList.add("loading-message--error");
    }
    const spinner = this.querySelector(".loading-spinner");
    if (spinner) spinner.style.display = "none";
    stopMusic();
  }

  _updateSteps() {
    const list = this.querySelector(".loading-steps");
    if (!list) return;
    list.innerHTML = this._steps
      .map((s) => {
        const icon = s.status === "done"
          ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`
          : s.status === "active"
            ? `<span class="step-dot step-dot--active"></span>`
            : `<span class="step-dot"></span>`;
        return `<li class="loading-step loading-step--${s.status}">${icon}<span>${s.label}</span></li>`;
      })
      .join("");
  }

  _bindMute() {
    const btn = this.querySelector(".loading-mute");
    if (!btn) return;
    btn.addEventListener("click", () => {
      this._muted = !this._muted;
      const unmuted = btn.querySelector(".icon-unmuted");
      const muted = btn.querySelector(".icon-muted");
      if (this._muted) {
        stopMusic();
        unmuted.style.display = "none";
        muted.style.display = "block";
      } else {
        playMusic().catch(() => {});
        unmuted.style.display = "block";
        muted.style.display = "none";
      }
    });
  }

  render() {
    this._muted = false;
    this.style.display = "none";
    this.innerHTML = `
      <div class="loading-backdrop">
        <div class="loading-card">
          <div class="loading-spinner">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <circle cx="24" cy="24" r="20" stroke="#dde1e6" stroke-width="4"/>
              <path d="M44 24c0-11.046-8.954-20-20-20" stroke="#dc1f2a" stroke-width="4" stroke-linecap="round">
                <animateTransform attributeName="transform" type="rotate" from="0 24 24" to="360 24 24" dur="1s" repeatCount="indefinite"/>
              </path>
            </svg>
          </div>
          <p class="loading-message">Generating your tailored CV...</p>
          <ul class="loading-steps"></ul>
          <button class="loading-mute" title="Toggle music">
            <svg class="icon-unmuted" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>
            <svg class="icon-muted" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>
          </button>
        </div>
      </div>
    `;
    this._bindMute();
  }
}

customElements.define("loading-overlay", LoadingOverlay);
