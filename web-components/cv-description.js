"use strict";

/**
 * cv-description
 * Renders the candidate description paragraph.
 *
 * @attr {string} text - Description text (max 350 chars)
 *
 * Usage:
 *   <cv-description text="Samuel is a T-shaped service designer..."></cv-description>
 *
 * Dependencies: styles/molecules/content.css
 */
class CvDescription extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["text"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const text = this.getAttribute("text") || "";
    this.innerHTML = `<p class="cv-description">${text}</p>`;
  }
}

customElements.define("app-cv-description", CvDescription);
