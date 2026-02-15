"use strict";

const TAG_CATEGORIES = {
  design: "cv-tag-design",
  research: "cv-tag-research",
  delivery: "cv-tag-delivery",
  engineering: "cv-tag-engineering",
  tools: "cv-tag-tools",
};

/**
 * cv-competencies
 * Renders key competency tags and narrative paragraph.
 *
 * @method setData({ tags, narrative }) - tags: array of { label, category? }, narrative: string (max 410 chars)
 *
 * Usage:
 *   const el = document.querySelector('cv-competencies');
 *   el.setData({
 *     tags: [{ label: "Figma", category: "tools" }],
 *     narrative: "Samuel's core strengths..."
 *   });
 *
 * Dependencies: styles/molecules/content.css
 */
class CvCompetencies extends HTMLElement {
  connectedCallback() {
    this._data = this._data || { tags: [], narrative: "" };
    this.render();
  }

  setData(data) {
    this._data = data || { tags: [], narrative: "" };
    this.render();
  }

  render() {
    const { tags, narrative } = this._data || { tags: [], narrative: "" };
    const tagHtml = (tags || [])
      .map((t) => {
        const cls = TAG_CATEGORIES[t.category] || "cv-tag-tools";
        return `<span class="cv-tag ${cls}">${t.label}</span>`;
      })
      .join("");

    this.innerHTML = `
      <section class="cv-section">
        <div class="cv-section-title">Key Competencies</div>
        <div class="cv-skill-tags">${tagHtml}</div>
        <p class="cv-competency-desc">${narrative || ""}</p>
      </section>
    `;
  }
}

customElements.define("app-cv-competencies", CvCompetencies);
