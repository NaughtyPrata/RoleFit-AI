/**
 * effect.cv_output_24014
 * Loads 24014 data from API and renders the print-friendly document.
 */
"use strict";

import { log } from "./effect.error.js";
import { API_BASE } from "./config.js";

function normalizeResponsibilities(responsibilities) {
  const rawItems = Array.isArray(responsibilities)
    ? responsibilities
    : [responsibilities || ""];
  const out = [];
  for (const item of rawItems) {
    const text = String(item || "");
    const pipeParts = text
      .split("|")
      .map((x) => x.trim())
      .filter(Boolean);
    const parts = [];
    for (const p of pipeParts.length ? pipeParts : [text]) {
      const hyphenParts = p
        .split(/\s-\s/g)
        .map((x) => x.trim())
        .filter(Boolean);
      if (hyphenParts.length) {
        parts.push(...hyphenParts);
      }
    }
    if (parts.length) out.push(...parts);
  }
  return out;
}

function normalizeAppointment(appointment) {
  return String(appointment || "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap((x) =>
      x
        .split(/\s-\s/g)
        .flatMap((part) => part.split(/\s*\/\s*/g))
        .map((part) => part.trim())
        .filter(Boolean)
    )
    .join(", ");
}

function render24014(doc, data) {
  const pp = data.personal_particulars || {};
  const profile = data.profile || {};
  const education = data.education || [];
  const employment = data.employment || [];
  const tech = data.technical_experience || [];
  const ref = data.reference || {};

  let html = "";

  html += '<table class="f24014-outer-table">';

  html +=
    '<tr><td class="f24014-header-cell">I. PERSONAL PARTICULARS</td></tr>';
  html += '<tr><td class="f24014-content-cell">';
  html += '<table class="f24014-inner-table">';
  html += `<tr><td class="f24014-label">Name of Staff:</td><td class="f24014-value">${escapeHtml(pp.name_of_staff || "")}</td></tr>`;
  html += `<tr><td class="f24014-label">Role & Level:</td><td class="f24014-value">${escapeHtml(pp.designation || "")}</td></tr>`;
  html += `<tr><td class="f24014-label">Years of Experience:</td><td class="f24014-value">${escapeHtml(pp.years_of_experience || "")}</td></tr>`;
  html += `<tr><td class="f24014-label">Citizenship:</td><td class="f24014-value">${escapeHtml(pp.citizenship || "")}</td></tr>`;
  html += `<tr><td class="f24014-label">Gender:</td><td class="f24014-value">${escapeHtml(pp.gender || "")}</td></tr>`;
  html += `<tr><td class="f24014-label">Country of Residence:</td><td class="f24014-value">${escapeHtml(pp.country_of_residence || "")}</td></tr>`;
  html += "</table></td></tr>";

  html +=
    '<tr><td class="f24014-header-cell">II. PROFILE (Brief description of past and present work portfolio)</td></tr>';
  html += '<tr><td class="f24014-content-cell">';
  if (profile.narrative) {
    html += `<div class="f24014-narrative">${escapeHtml(profile.narrative)}</div>`;
  }
  if (profile.key_achievements?.length) {
    html += '<p><strong>Key Achievements:</strong></p><ul class="f24014-ul">';
    for (const a of profile.key_achievements) {
      html += `<li>${escapeHtml(a)}</li>`;
    }
    html += "</ul>";
  }
  if (profile.past_works?.length) {
    const pronoun = profile.past_works_intro || "Their";
    html += `<p>${escapeHtml(pronoun)} past and present portfolio includes:</p><p><strong>Past works:</strong></p><ul class="f24014-ul">`;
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
  html += "</td></tr>";

  html +=
    '<tr><td class="f24014-header-cell">III. EDUCATION / PROFESSIONAL QUALIFICATIONS / CERTIFICATIONS</td></tr>';
  html += '<tr><td class="f24014-content-cell">';
  if (education.length) {
    html +=
      '<table class="f24014-inner-table"><thead><tr><th>Period</th><th>Discipline / University (Name and Country) / Certifications</th></tr></thead><tbody>';
    for (const e of education) {
      const combined = [e.discipline || "", e.institution || ""]
        .filter(Boolean)
        .join(" / ");
      html += `<tr><td>${escapeHtml(e.period || "")}</td><td>${escapeHtml(combined)}</td></tr>`;
    }
    html += "</tbody></table>";
  }
  html += "</td></tr>";

  html += '<tr><td class="f24014-header-cell">IV. EMPLOYMENT HISTORY</td></tr>';
  html += '<tr><td class="f24014-content-cell">';
  if (employment.length) {
    html +=
      '<table class="f24014-inner-table"><thead><tr><th>Period</th><th>Appointment / Organisations</th><th>Responsibilities</th></tr></thead><tbody>';
    for (const emp of employment) {
      const respList = normalizeResponsibilities(emp.responsibilities);
      const respHtml = respList.length
        ? `<ul class="f24014-ul">${respList.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>`
        : "";
      html += `<tr><td>${escapeHtml(emp.period || "")}</td><td>${escapeHtml(normalizeAppointment(emp.appointment))}</td><td>${respHtml}</td></tr>`;
    }
    html += "</tbody></table>";
  }
  html += "</td></tr>";

  html +=
    '<tr><td class="f24014-header-cell">V. PROFESSIONAL / TECHNICAL EXPERIENCE RELEVANT TO THIS TENDER (e.g. experience on pre-requisite skill sets, length and period of exposure etc.)</td></tr>';
  html += '<tr><td class="f24014-content-cell">';
  html +=
    '<table class="f24014-inner-table"><thead><tr><th>S/N</th><th>Areas of experience</th><th>Number of year(s)</th></tr></thead><tbody>';
  let sn = 1;
  for (const cat of tech) {
    for (const b of cat.bullets || []) {
      const m = (b || "").match(/^(.+?)\s*[–-]\s*(\d+(?:\.\d+)?)\+?\s*years?/i);
      const area = m
        ? m[1].trim()
        : (b || "").replace(/\s*[–-]\s*\d+.*$/, "").trim() || b;
      const years = m ? m[2] : "";
      html += `<tr><td>${sn++}</td><td>${escapeHtml(area)}</td><td>${escapeHtml(years)}</td></tr>`;
    }
  }
  html += "</tbody></table></td></tr>";

  html += '<tr><td class="f24014-header-cell">VI. REFERENCE SITES</td></tr>';
  html += '<tr><td class="f24014-content-cell">';
  if (Array.isArray(ref.sites) && ref.sites.length) {
    html +=
      '<table class="f24014-inner-table"><thead><tr><th>S/N</th><th>Name of Company (i.e. Customer)</th><th>Details of Past / Current Contracts executed by the Supplier</th><th>Total Value of Contract</th><th>Percentage of Work Completed</th><th>Date of Completion</th></tr></thead><tbody>';
    for (const s of ref.sites) {
      html += `<tr><td>${escapeHtml(s.sn || "")}</td><td>${escapeHtml(s.name_of_company || "")}</td><td>${escapeHtml(s.contract_details || "")}</td><td>${escapeHtml(s.total_value_of_contract || "")}</td><td>${escapeHtml(s.percentage_of_work_completed || "")}</td><td>${escapeHtml(s.date_of_completion || "")}</td></tr>`;
    }
    html += "</tbody></table>";
  } else {
    html += `<p>Email: ${escapeHtml(ref.email || "")}</p>`;
    html += `<p>Phone: ${escapeHtml(ref.phone || "")}</p>`;
  }
  html += "</td></tr>";

  html += "</table>";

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
    const res = await fetch(
      `${API_BASE}/render/24014?variant_id=${encodeURIComponent(variantId)}`
    );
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
