"use strict";

import "./cv-topbar.js";
import "./cv-portrait.js";
import "./cv-stats.js";
import "./cv-certs.js";
import "./cv-domains.js";
import "./cv-description.js";
import "./cv-competencies.js";
import "./cv-projects.js";
import "./cv-footer.js";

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
      <cv-topbar title="${rewrite.header_title}"></cv-topbar>

      <div class="cv-body">
        <aside class="cv-left">
          <cv-portrait
            src="${profile.portrait_url}"
            name="${profile.name}"
            department="${profile.department}">
          </cv-portrait>
          <cv-stats></cv-stats>
          <cv-certs></cv-certs>
          <cv-domains></cv-domains>
        </aside>

        <main class="cv-right">
          <cv-description text="${rewrite.description}"></cv-description>
          <cv-competencies></cv-competencies>
          <cv-projects></cv-projects>
        </main>
      </div>

      <cv-footer
        logo="${config.logo_url}"
        text="${config.confidential_text}">
      </cv-footer>
    `;

    this.querySelector("cv-stats").setData(rewrite.experience_stats);
    this.querySelector("cv-certs").setData(rewrite.certifications || []);
    this.querySelector("cv-domains").setData(rewrite.domains || []);
    this.querySelector("cv-competencies").setData(rewrite.competencies);
    this.querySelector("cv-projects").setData(rewrite.projects);
  }
}

customElements.define("cv-canvas", CvCanvas);
