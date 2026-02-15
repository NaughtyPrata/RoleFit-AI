"use strict";

/**
 * cv-topbar
 * Renders the header title bar with divider.
 *
 * @attr {string} title - Header title text (max 75 chars)
 *
 * Usage:
 *   <cv-topbar title="Dedicated Service Designer for Healthcare"></cv-topbar>
 *
 * Dependencies: styles/atoms/layout.css
 */
class CvTopbar extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["title"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const title = this.getAttribute("title") || "";
    this.innerHTML = `
      <header class="cv-topbar">
        <div class="cv-topbar-title">${title}</div>
      </header>
      <div class="cv-topbar-divider"></div>
    `;
  }
}

customElements.define("app-cv-topbar", CvTopbar);
