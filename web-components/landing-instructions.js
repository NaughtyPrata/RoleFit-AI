"use strict";

class LandingInstructions extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  get value() {
    return this.querySelector("textarea")?.value || "";
  }

  render() {
    const label = this.getAttribute("label") || "Special Instructions";
    const placeholder = this.getAttribute("placeholder") || "";

    this.innerHTML = `
      <div class="instructions-section">
        <label class="instructions-label">${label}</label>
        <textarea
          class="instructions-input"
          rows="4"
          placeholder="${placeholder}"
        ></textarea>
      </div>
    `;
  }
}

customElements.define("landing-instructions", LandingInstructions);
