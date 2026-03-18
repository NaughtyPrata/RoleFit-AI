"use strict";

class LandingDropZone extends HTMLElement {
  connectedCallback() {
    this.render();
    this._bindEvents();
  }

  static get observedAttributes() {
    return ["label", "hint", "accept", "icon"];
  }

  attributeChangedCallback() {
    this.render();
    this._bindEvents();
  }

  get file() {
    return this._file || null;
  }

  _getAllowedExtensions() {
    const accept = this.getAttribute("accept") || "";
    return accept
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  _validateFile(file) {
    const allowed = this._getAllowedExtensions();
    if (!allowed.length) return null;

    const ext = "." + file.name.split(".").pop().toLowerCase();
    if (!allowed.includes(ext)) {
      const names = allowed
        .map((e) => e.replace(".", "").toUpperCase())
        .join(", ");
      return `Invalid format. Please upload a ${names} file.`;
    }
    return null;
  }

  _getIcon() {
    const icon = this.getAttribute("icon") || "upload";
    if (icon === "document") {
      return `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
        <polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/>
        <line x1="16" y1="17" x2="8" y2="17"/>
        <polyline points="10 9 9 9 8 9"/>
      </svg>`;
    }
    return `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="12" y1="18" x2="12" y2="12"/>
      <line x1="9" y1="15" x2="12" y2="12"/>
      <line x1="15" y1="15" x2="12" y2="12"/>
    </svg>`;
  }

  render() {
    const label = this.getAttribute("label") || "";
    const hint = this.getAttribute("hint") || "";
    const accept = this.getAttribute("accept") || "";

    this.innerHTML = `
      <div class="drop-zone">
        <div class="drop-zone-icon">${this._getIcon()}</div>
        <div class="drop-zone-label">${label}</div>
        <div class="drop-zone-hint">${hint}</div>
        <div class="drop-zone-file"></div>
        <div class="drop-zone-error"></div>
        <input type="file" accept="${accept}" hidden />
      </div>
    `;
  }

  _bindEvents() {
    const zone = this.querySelector(".drop-zone");
    const input = this.querySelector("input[type=file]");
    const fileDisplay = this.querySelector(".drop-zone-file");
    const errorDisplay = this.querySelector(".drop-zone-error");
    if (!zone || !input) return;

    zone.addEventListener("click", () => input.click());

    zone.addEventListener("dragover", (e) => {
      e.preventDefault();
      zone.classList.add("drop-zone--over");
    });

    zone.addEventListener("dragleave", () => {
      zone.classList.remove("drop-zone--over");
    });

    zone.addEventListener("drop", (e) => {
      e.preventDefault();
      zone.classList.remove("drop-zone--over");
      const file = e.dataTransfer.files[0];
      if (file) this._processFile(file, zone, fileDisplay, errorDisplay);
    });

    input.addEventListener("change", () => {
      const file = input.files[0];
      if (file) this._processFile(file, zone, fileDisplay, errorDisplay);
      input.value = "";
    });
  }

  _processFile(file, zone, fileDisplay, errorDisplay) {
    const error = this._validateFile(file);
    if (error) {
      this._showError(error, zone, fileDisplay, errorDisplay);
      return;
    }
    this._clearError(zone, errorDisplay);
    this._file = file;
    fileDisplay.textContent = file.name;
    zone.classList.add("drop-zone--accepted");
    this.dispatchEvent(
      new CustomEvent("file-selected", { detail: { file }, bubbles: true })
    );
  }

  _showError(msg, zone, fileDisplay, errorDisplay) {
    this._file = null;
    fileDisplay.textContent = "";
    errorDisplay.textContent = msg;
    zone.classList.remove("drop-zone--accepted");
    zone.classList.add("drop-zone--error");
    zone.classList.add("drop-zone--shake");
    setTimeout(() => zone.classList.remove("drop-zone--shake"), 500);
    this.dispatchEvent(
      new CustomEvent("file-rejected", {
        detail: { message: msg },
        bubbles: true,
      })
    );
  }

  _clearError(zone, errorDisplay) {
    errorDisplay.textContent = "";
    zone.classList.remove("drop-zone--error");
  }

  clear() {
    this._file = null;
    const zone = this.querySelector(".drop-zone");
    const fileDisplay = this.querySelector(".drop-zone-file");
    const errorDisplay = this.querySelector(".drop-zone-error");
    if (fileDisplay) fileDisplay.textContent = "";
    if (errorDisplay) errorDisplay.textContent = "";
    if (zone) {
      zone.classList.remove("drop-zone--accepted", "drop-zone--error");
    }
  }
}

customElements.define("app-landing-drop-zone", LandingDropZone);
