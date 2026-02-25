/**
 * format_24014_assembler
 * Module: format_24014_assembler.js
 * Type: Pure (deterministic, no I/O)
 * Purpose: Assemble 24014 format from master_profile + fit_plan + jd_parse + manual_input.
 *
 * Depends on: None
 * Used by: orchestrator/pipeline.js, server/index.js
 * Side effects: None
 */
"use strict";

/**
 * Build profile narrative from summary array (short statements → prose).
 * @param {Array<{text: string}>} summary
 * @param {string} fullName
 * @returns {string}
 */
function buildNarrative(summary, fullName) {
  if (!summary?.length) return `${fullName} is a consulting professional.`;
  const statements = summary
    .map((s) => (s.text || "").trim().replace(/\.+$/, ""))
    .filter(Boolean);
  if (!statements.length) return `${fullName} is a consulting professional.`;
  const joined = statements.map((s) => (s.endsWith(".") ? s : `${s}.`)).join(" ");
  if (statements[0].toLowerCase().startsWith(fullName.toLowerCase())) {
    return joined;
  }
  return `${fullName}. ${joined}`;
}

const CATEGORY_LABELS = {
  design: "Design & UX",
  research: "Research & Insights",
  delivery: "Delivery & Project Management",
  engineering: "Engineering & Development",
  ai: "AI & Machine Learning",
  tools: "Tools & Technologies",
  domain: "Domain Experience",
  other: "Other Skills",
};

/**
 * Derive Section V from profile skills grouped by category. JD keywords inform
 * which skills to emphasise but we do not use full JD requirement text.
 */
function buildTechnicalExperience(jdParse, _fitPlan, profile) {
  const skills = profile.skills?.skill_items || [];
  const experience = profile.experience || [];
  const totalYears = inferTotalYears(experience);

  if (!skills.length) return [];

  const byCategory = new Map();
  const seen = new Set();

  for (const s of skills) {
    const label = (s.label || "").trim();
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    const cat = s.category || "other";
    const header = CATEGORY_LABELS[cat] || CATEGORY_LABELS.other;
    if (!byCategory.has(header)) byCategory.set(header, []);
    byCategory.get(header).push(`${label} – ${totalYears}+ years of experience`);
  }

  const categories = [];
  for (const [header, bullets] of byCategory) {
    if (bullets.length) categories.push({ header, bullets });
  }

  if (categories.length === 0 && skills.length > 0) {
    categories.push({
      header: "Key Skills",
      bullets: skills.slice(0, 12).map((s) => `${s.label} – ${totalYears}+ years of experience`),
    });
  }

  return categories;
}

function inferTotalYears(experience) {
  if (!experience?.length) return 1;
  const now = new Date();
  const currentYear = now.getFullYear();
  let totalMonths = 0;
  for (const exp of experience) {
    const d = (exp.dates || "").trim();
    const yearRange = d.match(/(\d{4})\s*[-–]\s*(\d{4}|Present|current)/i);
    const yearsOnly = d.match(/(\d+)\s*years?/i);
    const monthsOnly = d.match(/(\d+)\s*months?/i);
    if (yearRange) {
      const start = parseInt(yearRange[1], 10);
      const endStr = (yearRange[2] || "").toLowerCase();
      const end = endStr === "present" || endStr === "current" ? currentYear : parseInt(yearRange[2], 10);
      totalMonths += (end - start) * 12;
    } else if (yearsOnly) {
      totalMonths += parseInt(yearsOnly[1], 10) * 12;
    } else if (monthsOnly) {
      totalMonths += parseInt(monthsOnly[1], 10);
    }
  }
  return Math.max(1, Math.floor(totalMonths / 12));
}

/**
 * Assemble full 24014 output from profile, fit plan, JD parse, and manual input.
 * @param {object} params
 * @param {object} params.profile - master_profile.profile_json
 * @param {object} params.fitPlan - variant.fit_plan_json
 * @param {object} params.jdParse - variant.jd_parse_json
 * @param {object} params.manualInput - { gender, citizenship, country_of_residence, email?, phone? }
 */
export function assemble24014({ profile, fitPlan, jdParse, manualInput = {} }) {
  const candidate = profile.candidate || {};
  const fullName = candidate.full_name || "Unknown";
  const primaryTitle = candidate.primary_title || "";

  const genderRaw = (manualInput.gender || "").trim().toLowerCase();
  const genderDisplay = genderRaw ? genderRaw.charAt(0).toUpperCase() + genderRaw.slice(1) : "";

  const personalParticulars = {
    name_of_staff: fullName,
    designation: primaryTitle,
    gender: genderDisplay,
    citizenship: manualInput.citizenship || "",
    country_of_residence: manualInput.country_of_residence || "",
  };

  const summary = profile.summary || [];
  const narrative = buildNarrative(summary, fullName);

  const keyAchievements = [];
  for (const exp of profile.experience || []) {
    for (const h of exp.highlights || []) {
      const t = typeof h === "string" ? h : h.text;
      if (t) keyAchievements.push(t);
    }
  }
  const limitedKeyAchievements = keyAchievements.slice(0, 8);

  const pastWorks = (profile.experience || []).slice(1, 4).map((e) => {
    const roleOrg = [e.role, e.organization].filter(Boolean).join(" – ");
    return `${roleOrg}${e.dates ? ` (${e.dates})` : ""}`;
  });

  const notableProjects = (profile.projects || []).slice(0, 4).map((p) => ({
    name: p.name || "Project",
    description: (p.bullets || []).map((b) => (typeof b === "string" ? b : b.text)).join(" ").slice(0, 400),
  }));

  const presentWork =
    profile.experience?.[0] != null
      ? `${profile.experience[0].role || ""} at ${profile.experience[0].organization || ""}`.trim()
      : primaryTitle
        ? `${primaryTitle}`
        : "";

  const education = (profile.education || []).map((e) => ({
    period: e.year || "",
    discipline: e.label || "",
    institution: e.institution || "",
  }));

  const employment = (profile.experience || []).map((e) => ({
    period: e.dates || "",
    appointment: [e.role, e.organization].filter(Boolean).join(" | "),
    responsibilities: (e.highlights || []).map((h) => (typeof h === "string" ? h : h.text)).join(" | ").slice(0, 300),
  }));

  const technicalExperience = buildTechnicalExperience(jdParse, fitPlan, profile);

  const reference = {
    email: manualInput.email || candidate.email || "",
    phone: manualInput.phone || candidate.phone || "",
  };

  const possessivePronoun =
    genderDisplay === "Male" ? "His" : genderDisplay === "Female" ? "Her" : "Their";

  return {
    format: "24014",
    personal_particulars: personalParticulars,
    profile: {
      narrative,
      key_achievements: limitedKeyAchievements,
      past_works_intro: possessivePronoun,
      past_works: pastWorks,
      notable_projects: notableProjects,
      present_work: presentWork,
    },
    education,
    employment,
    technical_experience: technicalExperience,
    reference,
  };
}

/**
 * Transform 24014 format to cv_rewriter-like structure for AI reviewers.
 * Reviewers expect header_title, description, competencies, projects, experience_stats, certifications, domains.
 */
export function to24014ReviewableFormat(assembled) {
  if (!assembled || assembled.format !== "24014") return assembled;
  const pp = assembled.personal_particulars || {};
  const profile = assembled.profile || {};
  const techExp = assembled.technical_experience || [];
  const employment = assembled.employment || [];

  const competencyTags = [];
  for (const cat of techExp) {
    for (const b of cat.bullets || []) {
      const label = (b || "").replace(/\s*[–-]\s*\d+.*$/, "").trim();
      if (label) competencyTags.push(label);
    }
  }
  for (const a of profile.key_achievements || []) {
    if (typeof a === "string" && a.trim()) competencyTags.push(a.trim());
  }
  const tags = competencyTags.slice(0, 20);

  const projects = (profile.notable_projects || []).map((p) => ({
    title: p.name || "Project",
    description: p.description || "",
  }));

  const experienceStats = employment.map((e) => ({
    value: inferYears(e.period),
    unit: "years",
    label: e.appointment || "",
  })).filter((s) => s.label);

  const domains = techExp.map((c) => c.header).filter(Boolean);

  return {
    header_title: profile.present_work || pp.designation || "",
    description: profile.narrative || "",
    competencies: {
      tags,
      narrative: profile.narrative || "",
    },
    projects,
    experience_stats: experienceStats,
    certifications: [],
    domains,
  };
}

function inferYears(period) {
  if (!period || typeof period !== "string") return 1;
  const m = period.match(/(\d{4})\s*[-–]\s*(\d{4}|Present|current)/i);
  if (m) {
    const end = (m[2] || "").toLowerCase();
    const endYear = end === "present" || end === "current" ? new Date().getFullYear() : parseInt(m[2], 10);
    return Math.max(1, endYear - parseInt(m[1], 10));
  }
  const y = period.match(/(\d+)\s*years?/i);
  return y ? Math.max(1, parseInt(y[1], 10)) : 1;
}
