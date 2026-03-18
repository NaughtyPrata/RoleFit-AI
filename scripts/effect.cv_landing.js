/**
 * effect.cv_landing
 * Handles file uploads, gender selection, and pipeline polling on the landing page.
 */
"use strict";

import { log, showUserError } from "./effect.error.js";
import { API_BASE, POLL_INTERVAL_MS, POLL_MAX_ATTEMPTS } from "./config.js";
import { setCvReviewScores, clearCvReviewScores } from "./effect.state.js";
import "../web-components/landing-nav.js";
import "../web-components/landing-drop-zone.js";
import "../web-components/landing-instructions.js";
import "../web-components/landing-footer.js";
import "../web-components/loading-overlay.js";

document.addEventListener("DOMContentLoaded", () => {
  const cvDrop = document.getElementById("drop-cv");
  const cvDocxDrop = document.getElementById("drop-cv-docx");
  const jdDrop = document.getElementById("drop-jd");
  const btn = document.getElementById("btn-generate");
  const overlay = document.getElementById("loading-overlay");
  const genderToggle = document.getElementById("gender-toggle");
  const formatToggle = document.getElementById("format-toggle");
  const manualInputSection = document.getElementById("manual-input-24014");
  let selectedGender = "female";
  let selectedFormat = "standard";

  formatToggle?.addEventListener("click", (e) => {
    const formatBtn = e.target.closest(".format-btn");
    if (!formatBtn) return;
    formatToggle
      .querySelectorAll(".format-btn")
      .forEach((b) => b.classList.remove("format-btn--active"));
    formatBtn.classList.add("format-btn--active");
    selectedFormat = formatBtn.dataset.value;
    if (manualInputSection) {
      manualInputSection.hidden = selectedFormat !== "24014";
    }
    if (cvDocxDrop) {
      cvDocxDrop.hidden = selectedFormat !== "24014";
    }
    updateButton();
  });

  genderToggle?.addEventListener("click", (e) => {
    const btn = e.target.closest(".gender-btn");
    if (!btn) return;
    genderToggle
      .querySelectorAll(".gender-btn")
      .forEach((b) => b.classList.remove("gender-btn--active"));
    btn.classList.add("gender-btn--active");
    selectedGender = btn.dataset.value;
  });

  const input24014Ids = [
    "input-years-experience",
    "input-citizenship",
    "input-country",
    "input-email",
    "input-phone",
  ];

  function is24014FieldsValid() {
    if (selectedFormat !== "24014") return true;
    return input24014Ids.every(
      (id) => (document.getElementById(id)?.value || "").trim() !== ""
    );
  }

  function updateButton() {
    const hasBaseFiles = cvDrop?.file && jdDrop?.file;
    const has24014Docx = selectedFormat !== "24014" || cvDocxDrop?.file;
    const canProceed =
      hasBaseFiles &&
      has24014Docx &&
      (selectedFormat !== "24014" || is24014FieldsValid());
    btn.disabled = !canProceed;
  }

  cvDrop?.addEventListener("file-selected", updateButton);
  cvDocxDrop?.addEventListener("file-selected", updateButton);
  jdDrop?.addEventListener("file-selected", updateButton);
  cvDrop?.addEventListener("file-rejected", updateButton);
  cvDocxDrop?.addEventListener("file-rejected", updateButton);
  jdDrop?.addEventListener("file-rejected", updateButton);

  input24014Ids.forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateButton);
    document.getElementById(id)?.addEventListener("change", updateButton);
  });

  btn?.addEventListener("click", async () => {
    if (!cvDrop?.file || !jdDrop?.file) return;
    if (selectedFormat === "24014" && !cvDocxDrop?.file) {
      showUserError("Please upload the GovTech 24014 DOCX file");
      return;
    }

    if (selectedFormat === "24014" && !is24014FieldsValid()) {
      showUserError(
        "Please fill in all additional details (required for 24014)"
      );
      return;
    }

    const instructions =
      document.querySelector("app-landing-instructions")?.value || "";
    const form = new FormData();
    form.append("cv", cvDrop.file);
    form.append("jd", jdDrop.file);
    form.append("instructions", instructions);
    form.append("gender", selectedGender);
    form.append("format", selectedFormat);
    if (selectedFormat === "24014") {
      form.append("cv_docx", cvDocxDrop.file);
      form.append(
        "years_of_experience",
        document.getElementById("input-years-experience")?.value || ""
      );
      form.append(
        "citizenship",
        document.getElementById("input-citizenship")?.value || ""
      );
      form.append(
        "country_of_residence",
        document.getElementById("input-country")?.value || ""
      );
      form.append("email", document.getElementById("input-email")?.value || "");
      form.append("phone", document.getElementById("input-phone")?.value || "");
    }

    btn.disabled = true;
    btn.textContent = "Processing...";

    try {
      const res = await fetch(`${API_BASE}/upload`, {
        method: "POST",
        body: form,
      });
      const data = await res.json();

      if (!data.ok) {
        showUserError(data.error || "Upload failed");
        btn.disabled = false;
        btn.textContent = "Generate CV";
        return;
      }

      overlay.show();
      overlay.setStep("extraction");
      await pollStatus(overlay, btn);
    } catch (err) {
      log("effect.cv_landing", "Upload failed", err);
      showUserError(
        "Upload failed: " + (err instanceof Error ? err.message : String(err))
      );
      btn.disabled = false;
      btn.textContent = "Generate CV";
    }
  });
});

document.getElementById("tracker-btn")?.addEventListener("click", async () => {
  const input = document.getElementById("tracker-input");
  const result = document.getElementById("tracker-result");
  const code = input.value.trim();
  if (!code) return;

  result.className = "tracker-result";
  result.textContent = "Looking up...";

  try {
    const res = await fetch(
      `${API_BASE}/tracker?code=${encodeURIComponent(code)}`
    );
    const data = await res.json();
    if (data.ok) {
      const date = new Date(data.generated_at + "Z").toLocaleDateString(
        "en-SG",
        {
          timeZone: "Asia/Singapore",
          year: "numeric",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }
      );
      result.className = "tracker-result tracker-result--found";
      result.textContent = `${data.candidate_name} — generated ${date}`;
    } else {
      result.className = "tracker-result tracker-result--error";
      result.textContent = "No CV found for this reference code";
    }
  } catch {
    result.className = "tracker-result tracker-result--error";
    result.textContent = "Lookup failed — check server connection";
  }
});

async function pollStatus(overlay, btn) {
  for (let i = 0; i < POLL_MAX_ATTEMPTS; i++) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    try {
      const res = await fetch(`${API_BASE}/status`);
      const data = await res.json();

      if (data.step) {
        overlay.setStep(data.step);
      }

      if (data.status === "complete" && data.variant_id) {
        overlay.setComplete();
        if (data.scores) {
          setCvReviewScores(data.scores);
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
    } catch {
      /* keep polling */
    }
  }
  overlay.setError("Timeout — check server logs");
  await new Promise((r) => setTimeout(r, 3000));
  overlay.hide();
  btn.disabled = false;
  btn.textContent = "Generate CV";
}
