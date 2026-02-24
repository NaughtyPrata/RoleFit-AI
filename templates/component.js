/**
 * component.[name]
 * [One-line purpose. Light DOM only, no Shadow DOM.]
 */
"use strict";

class ComponentName extends HTMLElement {
  connectedCallback() {
    this.render();
  }

  static get observedAttributes() {
    return [];
  }

  attributeChangedCallback() {
    this.render();
  }

  render() {
    const text = this.getAttribute("text") || "";
    this.innerHTML = `
      <div class="organism-[name]">${text}</div>
    `;
  }
}

customElements.define("app-[name]", ComponentName);
