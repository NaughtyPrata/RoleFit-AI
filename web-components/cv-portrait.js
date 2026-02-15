"use strict";

/**
 * cv-portrait
 * Renders the portrait image, candidate name, and department.
 *
 * @attr {string} src - Portrait image URL
 * @attr {string} name - Candidate full name
 * @attr {string} department - Department or practice name
 *
 * Usage:
 *   <cv-portrait src="/portraits/samuel-tan-01.jpg" name="Samuel Tan" department="Consulting and Design"></cv-portrait>
 *
 * Dependencies: styles/molecules/sidebar.css
 */
class CvPortrait extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["src", "name", "department"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const src = this.getAttribute("src") || "";
    const name = this.getAttribute("name") || "";
    const department = this.getAttribute("department") || "";
    this.innerHTML = `
      <div class="cv-portrait-wrapper">
        <img src="${src}" alt="${name}" />
      </div>
      <div class="cv-left-identity">
        <div class="cv-left-name">${name}</div>
        <div class="cv-left-dept">${department}</div>
      </div>
    `;
  }
}

customElements.define("app-cv-portrait", CvPortrait);
