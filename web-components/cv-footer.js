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
    return ["logo", "text", "data-ref"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const logo = this.getAttribute("logo") || "";
    const text = this.getAttribute("text") || "";
    const ref = this.getAttribute("data-ref") || "";
    const logoEl = logo
      ? `<div class="cv-footer-logo"><img src="${logo}" alt="Logo" /></div>`
      : "";
    const textEl =
      text || ref
        ? `<div class="cv-footer-text">${text}${ref ? `<span class="cv-footer-ref">${ref}</span>` : ""}</div>`
        : "";
    this.innerHTML = `<footer class="cv-footer">${logoEl}${textEl}</footer>`;
  }
}

customElements.define("app-cv-footer", CvFooter);
