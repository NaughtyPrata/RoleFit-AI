/**
 * effect.cv_output_24014
 * Loads 24014 data from API and renders the print-friendly document.
 */
"use strict";

import { log } from "./effect.error.js";
import { API_BASE } from "./config.js";

function render24014(doc, data) {
  const pp = data.personal_particulars || {};
  const profile = data.profile || {};
  const education = data.education || [];
  const employment = data.employment || [];
  const tech = data.technical_experience || [];
  const ref = data.reference || {};

  let html = "";

  html += '<section class="f24014-section">';
  html += '<h2 class="f24014-section-title">I. PERSONAL PARTICULARS</h2>';
  html += `<div class="f24014-field-row"><span class="f24014-field-label">Name of Staff:</span><span class="f24014-field-value">${escapeHtml(pp.name_of_staff || "")}</span></div>`;
  html += `<div class="f24014-field-row"><span class="f24014-field-label">Designation:</span><span class="f24014-field-value">${escapeHtml(pp.designation || "")}</span></div>`;
  html += `<div class="f24014-field-row"><span class="f24014-field-label">Gender:</span><span class="f24014-field-value">${escapeHtml(pp.gender || "")}</span></div>`;
  html += `<div class="f24014-field-row"><span class="f24014-field-label">Citizenship:</span><span class="f24014-field-value">${escapeHtml(pp.citizenship || "")}</span></div>`;
  html += `<div class="f24014-field-row"><span class="f24014-field-label">Country of Residence:</span><span class="f24014-field-value">${escapeHtml(pp.country_of_residence || "")}</span></div>`;
  html += "</section>";

  html += '<section class="f24014-section">';
  html += '<h2 class="f24014-section-title">II. PROFILE (Brief description of past and present work portfolio)</h2>';
  if (profile.narrative) {
    html += `<div class="f24014-narrative">${escapeHtml(profile.narrative)}</div>`;
  }
  if (profile.key_achievements?.length) {
    html += "<p><strong>Key Achievements:</strong></p>";
    html += '<ul class="f24014-ul">';
    for (const a of profile.key_achievements) {
      html += `<li>${escapeHtml(a)}</li>`;
    }
    html += "</ul>";
  }
  if (profile.past_works?.length) {
    const pronoun = profile.past_works_intro || "Their";
    html += `<p>${escapeHtml(pronoun)} past and present portfolio includes:</p><p><strong>Past works:</strong></p>`;
    html += '<ul class="f24014-ul">';
    for (const w of profile.past_works) {
      html += `<li>${escapeHtml(w)}</li>`;
    }
    html += "</ul>";
  }
  if (profile.notable_projects?.length) {
    html += "<p><strong>Other Notable Projects:</strong></p>";
    let letter = 97;
    for (const p of profile.notable_projects) {
      const chr = String.fromCharCode(letter++);
      html += `<p>${chr}. <strong>${escapeHtml(p.name || "")}</strong> – ${escapeHtml(p.description || "")}</p>`;
    }
  }
  if (profile.present_work) {
    html += `<p><strong>Present Work:</strong></p><p>${escapeHtml(profile.present_work)}</p>`;
  }
  html += "</section>";

  html += '<section class="f24014-section">';
  html += '<h2 class="f24014-section-title">III. EDUCATION / PROFESSIONAL QUALIFICATIONS / CERTIFICATIONS</h2>';
  if (education.length) {
    html += '<table class="f24014-table"><thead><tr><th>Period</th><th>Discipline/Certifications</th><th>University/Institute (Name and Country)</th></tr></thead><tbody>';
    for (const e of education) {
      html += `<tr><td>${escapeHtml(e.period || "")}</td><td>${escapeHtml(e.discipline || "")}</td><td>${escapeHtml(e.institution || "")}</td></tr>`;
    }
    html += "</tbody></table>";
  }
  html += "</section>";

  html += '<section class="f24014-section">';
  html += '<h2 class="f24014-section-title">IV. EMPLOYMENT HISTORY</h2>';
  if (employment.length) {
    html += '<table class="f24014-table"><thead><tr><th>Period</th><th>Appointment / Organisations</th><th>Responsibilities</th></tr></thead><tbody>';
    for (const emp of employment) {
      html += `<tr><td>${escapeHtml(emp.period || "")}</td><td>${escapeHtml(emp.appointment || "")}</td><td>${escapeHtml(emp.responsibilities || "")}</td></tr>`;
    }
    html += "</tbody></table>";
  }
  html += "</section>";

  html += '<section class="f24014-section">';
  html += '<h2 class="f24014-section-title">V. PROFESSIONAL / TECHNICAL EXPERIENCE RELEVANT TO THIS TENDER</h2>';
  for (const cat of tech) {
    if (cat.header) {
      html += `<p class="f24014-category-header">${escapeHtml(cat.header)}</p>`;
    }
    if (cat.bullets?.length) {
      html += '<ul class="f24014-category-bullets">';
      for (const b of cat.bullets) {
        html += `<li>${escapeHtml(b)}</li>`;
      }
      html += "</ul>";
    }
  }
  html += "</section>";

  html += '<section class="f24014-section">';
  html += '<h2 class="f24014-section-title">VI. REFERENCE SITES</h2>';
  html += `<p>Email: ${escapeHtml(ref.email || "")}</p>`;
  html += `<p>Phone: ${escapeHtml(ref.phone || "")}</p>`;
  html += "</section>";

  doc.innerHTML = html;
}

function escapeHtml(str) {
  if (str == null) return "";
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

document.getElementById("btn-print")?.addEventListener("click", () => {
  window.print();
});

document.getElementById("btn-export-word")?.addEventListener("click", (e) => {
  e.preventDefault();
  const params = new URLSearchParams(window.location.search);
  const variantId = params.get("variant_id");
  if (variantId) {
    window.location.href = `${API_BASE}/export/word/24014?variant_id=${encodeURIComponent(variantId)}`;
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const variantId = params.get("variant_id");
  const docEl = document.getElementById("doc-content");

  if (!variantId || !docEl) {
    docEl.innerHTML = "<p>Missing variant_id. Go back and generate a CV.</p>";
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/render/24014?variant_id=${encodeURIComponent(variantId)}`);
    const data = await res.json();

    if (!data.ok) {
      docEl.innerHTML = `<p>${escapeHtml(data.error || "Failed to load document")}</p>`;
      return;
    }

    render24014(docEl, data.data);
  } catch (err) {
    log("effect.cv_output_24014", "Failed to load 24014 data", err);
    docEl.innerHTML = "<p>Failed to load document. Check the console.</p>";
  }
});
