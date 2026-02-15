"use strict";

/**
 * cv-stats
 * Renders experience stat blocks (big number + unit + label).
 *
 * @method setData(stats) - Array of { value: number, unit: string, label: string }
 *
 * Usage:
 *   const el = document.querySelector('cv-stats');
 *   el.setData([{ value: 4, unit: "Years", label: "Service Design" }]);
 *
 * Dependencies: styles/molecules/stats.css
 */
class CvStats extends HTMLElement {
  connectedCallback() {
    this._data = this._data || [];
    this.render();
  }

  setData(stats) {
    this._data = stats || [];
    this.render();
  }

  render() {
    const blocks = (this._data || [])
      .map(
        (s) => `
      <div class="cv-stat-block">
        <span class="cv-stat-num">${s.value}</span>
        <div class="cv-stat-detail">
          <span class="cv-stat-unit">${s.unit}</span>
          <span class="cv-stat-lbl">${s.label}</span>
        </div>
      </div>`
      )
      .join("");
    this.innerHTML = `<div class="cv-stats-b">${blocks}</div>`;
  }
}

customElements.define("app-cv-stats", CvStats);
