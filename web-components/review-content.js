/**
 * app-review-content
 * Displays generated CV content for review (standard cv_rewriter format or GovTech 24014).
 * Depends on: review.css. Used by: cv-review.html via effect.cv_review.js
 */
"use strict";

class ReviewContent extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  setData(data) {
    this._data = data;
    this.render();
  }

  renderList(items) {
    return `<ul class="simple-list">${items.map((i) => `<li>${i}</li>`).join("")}</ul>`;
  }

  renderProjects(projects) {
    return projects
      .map(
        (p) => `
      <div class="project-item">
        <h4 class="project-title">${p.title}</h4>
        <p class="block-text">${p.description}</p>
      </div>`
      )
      .join("");
  }

  /** Renders GovTech 24014 sections: personal particulars, profile, employment, technical experience */
  render24014(d) {
    const pp = d.personal_particulars || {};
    const profile = d.profile || {};
    const techExp = d.technical_experience || [];

    const techBlocks = techExp
      .map(
        (c) => `
        <div class="content-block">
          <h3 class="block-label">${c.header || ""}</h3>
          ${this.renderList(c.bullets || [])}
        </div>`
      )
      .join("");

    return `
      <section class="review-content">
        <h2 class="content-heading">GovTech 24014 Content</h2>

        <div class="content-block">
          <h3 class="block-label">Personal Particulars</h3>
          <p class="block-text">${pp.name_of_staff || ""} | ${pp.designation || ""} | ${pp.gender || ""} | ${pp.citizenship || ""} | ${pp.country_of_residence || ""}</p>
        </div>

        <div class="content-block">
          <h3 class="block-label">Profile Narrative</h3>
          <p class="block-text">${profile.narrative || ""}</p>
        </div>

        <div class="content-block">
          <h3 class="block-label">Key Achievements</h3>
          ${this.renderList(profile.key_achievements || [])}
        </div>

        <div class="content-block">
          <h3 class="block-label">Notable Projects</h3>
          ${this.renderProjects((profile.notable_projects || []).map((p) => ({ title: p.name, description: p.description })))}
        </div>

        <div class="content-block">
          <h3 class="block-label">Employment</h3>
          ${this.renderList((d.employment || []).map((e) => `${e.appointment || ""} (${e.period || ""})`))}
        </div>

        ${techBlocks}
      </section>
    `;
  }

  render() {
    const d = this._data;
    if (!d) return;

    if (d.format === "24014" && d.personal_particulars) {
      this.innerHTML = this.render24014(d);
      return;
    }

    const competencyTags = (d.competencies?.tags || []).map((t) =>
      typeof t === "string" ? t : t.label
    );
    const experienceItems = (d.experience_stats || []).map(
      (s) => `${s.value} ${s.unit} \u2014 ${s.label}`
    );

    this.innerHTML = `
      <section class="review-content">
        <h2 class="content-heading">Generated CV Content</h2>

        <div class="content-block">
          <h3 class="block-label">Header Title</h3>
          <p class="block-text">${d.header_title || ""}</p>
        </div>

        <div class="content-block">
          <h3 class="block-label">Description</h3>
          <p class="block-text">${d.description || ""}</p>
        </div>

        <div class="content-block">
          <h3 class="block-label">Key Competencies</h3>
          ${this.renderList(competencyTags)}
          ${d.competencies?.narrative ? `<p class="block-text block-narrative">${d.competencies.narrative}</p>` : ""}
        </div>

        <div class="content-block">
          <h3 class="block-label">Project Highlights</h3>
          ${this.renderProjects(d.projects || [])}
        </div>

        <div class="content-block">
          <h3 class="block-label">Experience</h3>
          ${this.renderList(experienceItems)}
        </div>

        ${
          d.certifications?.length
            ? `<div class="content-block">
          <h3 class="block-label">Certifications</h3>
          ${this.renderList(d.certifications)}
        </div>`
            : ""
        }

        <div class="content-block">
          <h3 class="block-label">Domains</h3>
          ${this.renderList(d.domains || [])}
        </div>
      </section>
    `;
  }
}

customElements.define("app-review-content", ReviewContent);
