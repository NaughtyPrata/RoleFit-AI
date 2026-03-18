"use strict";

class ReviewFeedback extends HTMLElement {
  connectedCallback() {
    this.render();
    this.querySelector(".btn-regenerate")?.addEventListener("click", () => {
      this.dispatchEvent(
        new CustomEvent("regenerate", {
          detail: {
            feedback: this.querySelector(".feedback-input")?.value || "",
          },
          bubbles: true,
        })
      );
    });
    this.querySelector(".btn-accept")?.addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("accept", { bubbles: true }));
    });
  }

  render() {
    this.innerHTML = `
      <aside class="review-sidebar">
        <h2 class="sidebar-heading">Feedback to Composer</h2>
        <p class="sidebar-hint">Tell the AI what to change. Your comments will be sent to the composer on regeneration.</p>
        <textarea
          class="feedback-input"
          placeholder="e.g. Make the description more concise. Emphasise cloud migration experience. Remove the banking project."
        ></textarea>
        <div class="sidebar-actions">
          <button class="btn-regenerate"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10"/><path d="M20.49 15a9 9 0 0 1-14.85 3.36L1 14"/></svg> Regenerate</button>
          <button class="btn-accept">Accept &amp; Export</button>
        </div>
      </aside>
    `;
  }
}

customElements.define("app-review-feedback", ReviewFeedback);
