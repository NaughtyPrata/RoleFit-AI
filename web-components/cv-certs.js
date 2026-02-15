"use strict";

/**
 * cv-certs
 * Renders a list of certifications on the left sidebar.
 *
 * @method setData(certs) - Array of strings (max 4, each max 30 chars)
 *
 * Usage:
 *   const el = document.querySelector('cv-certs');
 *   el.setData(["Google UX Design Certificate", "AWS Cloud Practitioner"]);
 *
 * Dependencies: styles/molecules/sidebar.css
 */
class CvCerts extends HTMLElement {
  connectedCallback() {
    this._data = this._data || [];
    this.render();
  }

  setData(certs) {
    this._data = certs || [];
    this.render();
  }

  render() {
    const items = (this._data || [])
      .map((c) => `<div class="cv-left-section-item">${c}</div>`)
      .join("");
    this.innerHTML = items.length
      ? `<div class="cv-left-section">
          <div class="cv-left-section-title">Certifications</div>
          ${items}
        </div>`
      : "";
  }
}

customElements.define("app-cv-certs", CvCerts);
