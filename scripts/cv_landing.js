"use strict";

import "../web-components/landing-nav.js";
import "../web-components/landing-drop-zone.js";
import "../web-components/landing-instructions.js";
import "../web-components/landing-footer.js";
import "../web-components/loading-overlay.js";

document.addEventListener("DOMContentLoaded", () => {
  const cvDrop = document.getElementById("drop-cv");
  const jdDrop = document.getElementById("drop-jd");
  const btn = document.getElementById("btn-generate");
  const overlay = document.getElementById("loading-overlay");
  const genderToggle = document.getElementById("gender-toggle");
  let selectedGender = "female";

  genderToggle?.addEventListener("click", (e) => {
    const btn = e.target.closest(".gender-btn");
    if (!btn) return;
    genderToggle.querySelectorAll(".gender-btn").forEach((b) => b.classList.remove("gender-btn--active"));
    btn.classList.add("gender-btn--active");
    selectedGender = btn.dataset.value;
  });

  function updateButton() {
    btn.disabled = !(cvDrop?.file && jdDrop?.file);
  }

  cvDrop?.addEventListener("file-selected", updateButton);
  jdDrop?.addEventListener("file-selected", updateButton);
  cvDrop?.addEventListener("file-rejected", updateButton);
  jdDrop?.addEventListener("file-rejected", updateButton);

  btn?.addEventListener("click", async () => {
    if (!cvDrop?.file || !jdDrop?.file) return;

    const instructions = document.querySelector("landing-instructions")?.value || "";
    const form = new FormData();
    form.append("cv", cvDrop.file);
    form.append("jd", jdDrop.file);
    form.append("instructions", instructions);
    form.append("gender", selectedGender);

    btn.disabled = true;
    btn.textContent = "Processing...";

    try {
      const res = await fetch("/api/upload", { method: "POST", body: form });
      const data = await res.json();

      if (!data.ok) {
        alert(data.error || "Upload failed");
        btn.disabled = false;
        btn.textContent = "Generate CV";
        return;
      }

      overlay.show();
      overlay.setStep("extraction");
      await pollStatus(overlay, btn);
    } catch (err) {
      alert("Upload failed: " + err.message);
      btn.disabled = false;
      btn.textContent = "Generate CV";
    }
  });
});

async function pollStatus(overlay, btn) {
  const maxAttempts = 120;
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const res = await fetch("/api/status");
      const data = await res.json();

      if (data.step) {
        overlay.setStep(data.step);
      }

      if (data.status === "complete" && data.variant_id) {
        overlay.setComplete();
        if (data.scores) {
          sessionStorage.setItem("cv_review_scores", JSON.stringify(data.scores));
        }
        await new Promise((r) => setTimeout(r, 600));
        window.location.href = `/cv-review.html?variant_id=${data.variant_id}`;
        return;
      }

      if (data.status === "error") {
        overlay.setError(data.error || "Pipeline failed");
        await new Promise((r) => setTimeout(r, 3000));
        overlay.hide();
        btn.disabled = false;
        btn.textContent = "Generate CV";
        return;
      }
    } catch { /* keep polling */ }
  }
  overlay.setError("Timeout — check server logs");
  await new Promise((r) => setTimeout(r, 3000));
  overlay.hide();
  btn.disabled = false;
  btn.textContent = "Generate CV";
}
