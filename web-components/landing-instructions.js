"use strict";

class LandingInstructions extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  get value() {
    return this.querySelector("textarea")?.value || "";
  }

  render() {
    const labelText = this.getAttribute("label") || "Special Instructions";
    const placeholder = this.getAttribute("placeholder") || "";
    const textareaId = `instructions-textarea-${Math.random().toString(36).slice(2, 9)}`;

    this.innerHTML = `
      <div class="instructions-section">
        <label class="instructions-label" for="${textareaId}">${labelText}</label>
        <textarea
          id="${textareaId}"
          class="instructions-input"
          rows="4"
          placeholder="${placeholder}"
        ></textarea>
      </div>
    `;
  }
}

customElements.define("app-landing-instructions", LandingInstructions);
