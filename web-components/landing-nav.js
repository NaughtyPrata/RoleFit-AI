"use strict";

class LandingNav extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["logo", "title", "back-href", "step"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const logo = this.getAttribute("logo") || "";
    const title = this.getAttribute("title") || "";
    const backHref = this.getAttribute("back-href");
    const step = this.getAttribute("step");

    const backEl = backHref
      ? `<a href="${backHref}" class="nav-back" title="Back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
        </a>`
      : `<div class="nav-back-placeholder"></div>`;

    const stepEl = step ? `<span class="nav-step">${step}</span>` : "";
    const logoEl = logo ? `<img src="${logo}" alt="Logo" class="nav-logo" />` : "";

    this.innerHTML = `
      <nav class="nav">
        ${backEl}
        ${logoEl}
        <span class="nav-title">${title}</span>
        ${stepEl}
      </nav>
    `;
  }
}

customElements.define("app-landing-nav", LandingNav);
