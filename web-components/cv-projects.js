"use strict";

/**
 * cv-projects
 * Renders project highlight cards.
 *
 * @method setData(projects) - Array of { title: string (max 60), description: string }
 *   Total description budget ~1170 chars across all projects.
 *
 * Usage:
 *   const el = document.querySelector('cv-projects');
 *   el.setData([{ title: "Healthcare Portal", description: "Led the..." }]);
 *
 * Dependencies: styles/molecules/content.css
 */
class CvProjects extends HTMLElement {
  connectedCallback() {
    this._data = this._data || [];
    this.render();
  }

  setData(projects) {
    this._data = projects || [];
    this.render();
  }

  render() {
    const items = (this._data || [])
      .map(
        (p) => `
      <div class="cv-project-item">
        <div class="cv-project-name">${p.title}</div>
        <p class="cv-project-desc">${p.description}</p>
      </div>`
      )
      .join("");

    this.innerHTML = `
      <section class="cv-section">
        <div class="cv-section-title">Project Highlights</div>
        ${items}
      </section>
    `;
  }
}

customElements.define("app-cv-projects", CvProjects);
