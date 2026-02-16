"use strict";

/**
 * cv-canvas
 * Orchestrator component that builds the full CV layout.
 *
 * @method setData({ profile, rewrite, config }) - Renders the full CV
 *   profile: { name, department, portrait_url } from master_profile
 *   rewrite: cv_rewriter_output.schema.json shape
 *   config: { logo_url, confidential_text }
 *
 * Usage:
 *   const el = document.querySelector('cv-canvas');
 *   el.setData({ profile, rewrite, config });
 *
 * Dependencies: all cv-* web components, styles/atoms/layout.css
 */
class CvCanvas extends HTMLElement {
  connectedCallback() {
    this.classList.add("cv-canvas");
    if (this._data) this.render();
  }

  setData(data) {
    this._data = data;
    this.render();
  }

  render() {
    const { profile, rewrite, config } = this._data;

    this.innerHTML = `
      <app-cv-topbar title="${rewrite.header_title}"></app-cv-topbar>

      <div class="cv-body">
        <aside class="cv-left">
          <app-cv-portrait
            src="${profile.portrait_url}"
            name="${profile.name}"
            department="${profile.department}">
          </app-cv-portrait>
          <app-cv-stats></app-cv-stats>
          <app-cv-certs></app-cv-certs>
          <app-cv-domains></app-cv-domains>
        </aside>

        <main class="cv-right">
          <app-cv-description text="${rewrite.description}"></app-cv-description>
          <app-cv-competencies></app-cv-competencies>
          <app-cv-projects></app-cv-projects>
        </main>
      </div>

      <app-cv-footer
        logo="${config.logo_url}"
        text="${config.confidential_text}"
        data-ref="${config.tracker_code || ""}">
      </app-cv-footer>
    `;

    this.querySelector("app-cv-stats").setData(rewrite.experience_stats);
    this.querySelector("app-cv-certs").setData(rewrite.certifications || []);
    this.querySelector("app-cv-domains").setData(rewrite.domains || []);
    this.querySelector("app-cv-competencies").setData(rewrite.competencies);
    this.querySelector("app-cv-projects").setData(rewrite.projects);
  }
}

customElements.define("app-cv-canvas", CvCanvas);
