"use strict";

class LandingFooter extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return ["text"];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const text = this.getAttribute("text") || "";
    this.innerHTML = `
      <footer class="landing-footer">
        <span>${text}</span>
      </footer>
    `;
  }
}

customElements.define("app-landing-footer", LandingFooter);
