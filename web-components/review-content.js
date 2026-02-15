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

  render() {
    const d = this._data;
    if (!d) return;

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
