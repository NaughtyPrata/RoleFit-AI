"use strict";

/**
 * cv-footer
 * Renders the footer bar with logo and confidential text.
 *
 * @attr {string} logo - Logo image URL
 * @attr {string} text - Confidential/copyright text
 *
 * Usage:
 *   <cv-footer logo="/images/branding/temus_logo_reversed.svg" text="Confidential..."></cv-footer>
 *
 * Dependencies: styles/atoms/layout.css
 */
class CvFooter extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["logo", "text"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const logo = this.getAttribute("logo") || "";
    const text = this.getAttribute("text") || "";
    this.innerHTML = `
      <footer class="cv-footer">
        <div class="cv-footer-logo">
          <img src="${logo}" alt="Logo" />
        </div>
        <div class="cv-footer-text">${text}</div>
      </footer>
    `;
  }
}

customElements.define("app-cv-footer", CvFooter);
