"use strict";

/**
 * cv-domains
 * Renders domain experience list on the left sidebar.
 *
 * @method setData(domains) - Array of strings (max 3)
 *
 * Usage:
 *   const el = document.querySelector('cv-domains');
 *   el.setData(["Healthcare", "Government", "Financial Services"]);
 *
 * Dependencies: styles/molecules/sidebar.css
 */
class CvDomains extends HTMLElement {
  connectedCallback() {
    this._data = this._data || [];
    this.render();
  }

  setData(domains) {
    this._data = domains || [];
    this.render();
  }

  render() {
    const items = (this._data || [])
      .map((d) => `<div class="cv-left-section-item">${d}</div>`)
      .join("");
    this.innerHTML = items.length
      ? `<div class="cv-left-section">
          <div class="cv-left-section-title">Domain Experience</div>
          ${items}
        </div>`
      : "";
  }
}

customElements.define("app-cv-domains", CvDomains);
