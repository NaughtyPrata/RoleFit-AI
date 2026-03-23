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
  if (!summary?.length) return "Consulting professional.";
  const statements = summary
    .map((s) => (s.text || "").trim().replace(/\.+$/, ""))
    .filter(Boolean);
  if (!statements.length) return "Consulting professional.";
  const joined = statements
    .map((s) => (s.endsWith(".") ? s : `${s}.`))
    .join(" ");
  return joined;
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
 * Infer total years from experience dates (deterministic fallback when no manual/LLM value).
 * @param {Array<{dates?: string}>} experience
 * @returns {string} e.g. "5 years" or ""
 */
function calculateYearsFromExperience(experience) {
  if (!Array.isArray(experience) || !experience.length) return "";
  const thisYear = new Date().getFullYear();
  let earliest = thisYear;
  let latest = thisYear;
  for (const e of experience) {
    const d = (e.dates || "").trim();
    const m = d.match(/(\d{4})\s*[-–—]\s*(\d{4}|Present|Current|Now)/i);
    if (m) {
      const start = parseInt(m[1], 10);
      const endRaw = (m[2] || "").toLowerCase();
      const end =
        /present|current|now/.test(endRaw) ? thisYear : parseInt(m[2], 10);
      if (start < earliest) earliest = start;
      if (end > latest) latest = end;
    }
  }
  const years = Math.max(1, latest - earliest);
  return years ? `${years} years` : "";
}

/**
 * Parse years from user input (e.g. "5", "5 years", "5.5").
 * @param {string} input
 * @returns {number}
 */
function parseYearsFromInput(input) {
  if (!input || typeof input !== "string") return 1;
  const m = input.trim().match(/^(\d+(?:\.\d+)?)\s*(?:years?)?$/i);
  return m ? Math.max(1, Math.floor(parseFloat(m[1]))) : 1;
}

/**
 * Derive Section V from profile skills grouped by category. JD keywords inform
 * which skills to emphasise but we do not use full JD requirement text.
 * @param {object} jdParse
 * @param {object} _fitPlan
 * @param {object} profile
 * @param {number} totalYears - from user input (manualInput.years_of_experience)
 */
function buildTechnicalExperience(jdParse, _fitPlan, profile, totalYears) {
  const skills = profile.skills?.skill_items || [];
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
    byCategory
      .get(header)
      .push(`${label} – ${totalYears}+ years of experience`);
  }

  const categories = [];
  for (const [header, bullets] of byCategory) {
    if (bullets.length) categories.push({ header, bullets });
  }

  if (categories.length === 0 && skills.length > 0) {
    categories.push({
      header: "Key Skills",
      bullets: skills
        .slice(0, 12)
        .map((s) => `${s.label} – ${totalYears}+ years of experience`),
    });
  }

  return categories;
}

/**
 * Assemble full 24014 output from profile, fit plan, JD parse, and manual input.
 * @param {object} params
 * @param {object} params.profile - master_profile.profile_json
 * @param {object} params.fitPlan - variant.fit_plan_json
 * @param {object} params.jdParse - variant.jd_parse_json
 * @param {object} params.manualInput - { gender, years_of_experience, citizenship, country_of_residence, email?, phone? }
 * @param {object} [params.rewriterOutput] - AI-generated narrative from cv_24014_rewriter (narrative, key_achievements, employment, technical_experience)
 */
export function assemble24014({
  profile,
  fitPlan,
  jdParse,
  manualInput = {},
  rewriterOutput = null,
}) {
  if (profile?.source_24014?.format === "24014") {
    const profileWithoutSource = { ...profile };
    delete profileWithoutSource.source_24014;
    const fallbackFromPptx = assemble24014({
      profile: profileWithoutSource,
      fitPlan,
      jdParse,
      manualInput,
    });
    return assembleFromDocx24014(
      profile.source_24014,
      fallbackFromPptx,
      manualInput
    );
  }

  const candidate = profile.candidate || {};
  const fullName = candidate.full_name || "Unknown";
  const primaryTitle = candidate.primary_title || "";

  const genderRaw = (manualInput.gender || "").trim().toLowerCase();
  const genderDisplay = genderRaw
    ? genderRaw.charAt(0).toUpperCase() + genderRaw.slice(1)
    : "";

  const yearsInput = (manualInput.years_of_experience || "").trim();
  const yearsFromRewriter = (rewriterOutput?.years_of_experience || "").trim();
  const yearsFromProfile = calculateYearsFromExperience(
    profile.experience || []
  );
  const yearsNum = parseYearsFromInput(
    yearsInput || yearsFromRewriter || yearsFromProfile
  );
  const yearsDisplay =
    yearsInput ||
    yearsFromRewriter ||
    yearsFromProfile ||
    (yearsNum > 0 ? `${yearsNum} years` : "");

  const personalParticulars = {
    name_of_staff: fullName,
    designation: primaryTitle,
    years_of_experience: yearsDisplay,
    gender: genderDisplay,
    citizenship: manualInput.citizenship || "",
    country_of_residence: manualInput.country_of_residence || "",
  };

  const summary = profile.summary || [];
  const rawNarrative = rewriterOutput?.narrative?.trim()
    ? rewriterOutput.narrative
    : buildNarrative(summary, fullName);
  const narrative = truncate(rawNarrative, 600);

  let limitedKeyAchievements;
  if (rewriterOutput?.key_achievements?.length) {
    limitedKeyAchievements = rewriterOutput.key_achievements
      .slice(0, 8)
      .map((s) => truncate(String(s || ""), 250));
  } else {
    const keyAchievements = [];
    for (const exp of profile.experience || []) {
      for (const h of exp.highlights || []) {
        const t = typeof h === "string" ? h : h.text;
        if (t) keyAchievements.push(truncate(String(t), 250));
      }
    }
    limitedKeyAchievements = keyAchievements.slice(0, 8);
  }

  const pastWorks = (profile.experience || []).slice(1, 4).map((e) => {
    const roleOrg = [e.role, e.organization].filter(Boolean).join(" – ");
    return `${roleOrg}${e.dates ? ` (${e.dates})` : ""}`;
  });

  const notableProjects = (profile.projects || []).slice(0, 4).map((p) => ({
    name: p.name || "Project",
    description: (p.bullets || [])
      .map((b) => (typeof b === "string" ? b : b.text))
      .join(" "),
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

  const experienceList = profile.experience || [];
  const employment = experienceList.map((e, i) => {
    const period = e.dates || "";
    const appointment = [e.role, e.organization].filter(Boolean).join(", ");
    let responsibilities;
    if (
      rewriterOutput?.employment?.[i]?.responsibilities?.length
    ) {
      responsibilities = rewriterOutput.employment[i].responsibilities.map(
        (s) => truncate(String(s || ""), 150)
      );
    } else {
      responsibilities = (e.highlights || [])
        .map((h) => (typeof h === "string" ? h : h.text))
        .filter(Boolean);
    }
    return { period, appointment, responsibilities };
  });

  let technicalExperience =
    rewriterOutput?.technical_experience?.length
      ? rewriterOutput.technical_experience
      : buildTechnicalExperience(jdParse, fitPlan, profile, yearsNum);
  technicalExperience = technicalExperience.map((cat) => ({
    ...cat,
    bullets: (cat.bullets || []).map((b) =>
      truncate(String(b || ""), 80)
    ),
  }));

  const reference = {
    email: manualInput.email || candidate.email || "",
    phone: manualInput.phone || candidate.phone || "",
    sites: [],
  };

  const possessivePronoun =
    genderDisplay === "Male"
      ? "His"
      : genderDisplay === "Female"
        ? "Her"
        : "Their";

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
    technical_experience: dedupeTechnicalExperience(technicalExperience),
    reference,
  };
}

/** Truncate to maxLen, add ellipsis if cut. */
function truncate(str, maxLen) {
  if (typeof str !== "string" || maxLen <= 0) return str || "";
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3).trim() + "...";
}

function firstNonEmpty(...values) {
  for (const v of values) {
    if (typeof v !== "string") continue;
    const trimmed = v.trim();
    if (!trimmed) continue;
    // Ignore placeholders like ":" or "-"
    if (!/[A-Za-z0-9]/.test(trimmed)) continue;
    return trimmed;
  }
  return "";
}

function preferArray(primary, fallback) {
  return Array.isArray(primary) && primary.length ? primary : fallback;
}

function normalizeText(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim();
}

function isCurrentEmployment(period, appointment = "") {
  const haystack = `${period || ""} ${appointment || ""}`.toLowerCase();
  return /\b(present|current|now|till date|to date)\b/.test(haystack);
}

function isPeriodProperlyDocumented(period) {
  const normalized = normalizeText(period);
  if (!normalized) return false;
  // Accept common CV period formats as long as at least one explicit year exists.
  return /\b(19|20)\d{2}\b/.test(normalized);
}

function toEmploymentKey(item) {
  return [
    normalizeText(item?.period).toLowerCase(),
    normalizeText(item?.appointment).toLowerCase(),
  ].join("::");
}

function mergeEmploymentHistory(sourceEmployment, pptxEmployment) {
  const source = Array.isArray(sourceEmployment) ? sourceEmployment : [];
  const pptx = Array.isArray(pptxEmployment) ? pptxEmployment : [];

  if (!source.length) return pptx;
  if (!pptx.length) return source;

  // Keep DOCX rows unchanged by default.
  const docxLatest = source[0] || {};
  const latestIsTemus = /\btemus\b/i.test(`${docxLatest.appointment || ""}`);
  if (latestIsTemus) return source;

  // If DOCX latest role is not Temus, prepend one latest role from PPTX.
  const pptxCurrent = pptx.find((item) =>
    isCurrentEmployment(item?.period, item?.appointment)
  );
  const latestFromPptx = pptxCurrent || pptx[0];
  if (!latestFromPptx) return source;

  const normalizedLatest = {
    ...latestFromPptx,
    period: isPeriodProperlyDocumented(latestFromPptx?.period)
      ? latestFromPptx?.period || ""
      : "",
  };

  const seen = new Set(source.map((item) => toEmploymentKey(item)));
  const latestKey = toEmploymentKey(normalizedLatest);
  if (!latestKey || seen.has(latestKey)) return source;

  return [normalizedLatest, ...source];
}

function dedupeTechnicalExperience(technicalExperience) {
  const items = Array.isArray(technicalExperience) ? technicalExperience : [];
  const seen = new Set();
  const out = [];
  for (const cat of items) {
    const header = cat?.header || "Areas of experience";
    const dedupedBullets = [];
    for (const bulletRaw of cat?.bullets || []) {
      const bullet = String(bulletRaw || "").trim();
      if (!bullet) continue;
      const areaKey = bullet
        .replace(/\s*[–-]\s*\d+(?:\.\d+)?\s*years?.*$/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
      if (!areaKey || seen.has(areaKey)) continue;
      seen.add(areaKey);
      dedupedBullets.push(bullet);
    }
    if (dedupedBullets.length) out.push({ header, bullets: dedupedBullets });
  }
  return out;
}

function assembleFromDocx24014(source, fallbackFromPptx, manualInput = {}) {
  const sourcePersonal = source.personal_particulars || {};
  const sourceReference = source.reference || {};
  const fallbackPP = fallbackFromPptx.personal_particulars || {};
  const fallbackProfile = fallbackFromPptx.profile || {};
  const sourceProfile = source.profile || {};

  const personal_particulars = {
    name_of_staff: firstNonEmpty(
      sourcePersonal.name_of_staff,
      fallbackPP.name_of_staff
    ),
    // Latest role should come from PPTX-derived profile when available.
    designation: firstNonEmpty(
      fallbackPP.designation,
      sourcePersonal.designation
    ),
    years_of_experience: firstNonEmpty(
      manualInput.years_of_experience,
      sourcePersonal.years_of_experience,
      fallbackPP.years_of_experience
    ),
    gender: firstNonEmpty(
      manualInput.gender,
      sourcePersonal.gender,
      fallbackPP.gender
    ),
    citizenship: firstNonEmpty(
      manualInput.citizenship,
      sourcePersonal.citizenship,
      fallbackPP.citizenship
    ),
    country_of_residence: firstNonEmpty(
      manualInput.country_of_residence,
      sourcePersonal.country_of_residence,
      fallbackPP.country_of_residence
    ),
  };

  return {
    format: "24014",
    personal_particulars,
    profile: {
      ...fallbackProfile,
      ...sourceProfile,
      narrative: firstNonEmpty(
        sourceProfile.narrative,
        fallbackProfile.narrative
      ),
      key_achievements: preferArray(
        sourceProfile.key_achievements,
        fallbackProfile.key_achievements || []
      ),
      past_works: preferArray(
        sourceProfile.past_works,
        fallbackProfile.past_works || []
      ),
      notable_projects: preferArray(
        sourceProfile.notable_projects,
        fallbackProfile.notable_projects || []
      ),
      // Latest Temus role from PPTX should override DOCX present work if available.
      present_work: firstNonEmpty(
        fallbackProfile.present_work,
        sourceProfile.present_work
      ),
    },
    education: preferArray(source.education, fallbackFromPptx.education || []),
    // GovTech 24014 rule:
    // - Keep DOCX employment rows as-is.
    // - If DOCX latest role is not Temus, prepend one latest PPTX employment row.
    employment: mergeEmploymentHistory(
      source.employment,
      fallbackFromPptx.employment || []
    ),
    technical_experience: dedupeTechnicalExperience(
      preferArray(
        source.technical_experience,
        fallbackFromPptx.technical_experience || []
      )
    ),
    reference: {
      email: firstNonEmpty(
        manualInput.email,
        sourceReference.email,
        fallbackFromPptx.reference?.email
      ),
      phone: firstNonEmpty(
        manualInput.phone,
        sourceReference.phone,
        fallbackFromPptx.reference?.phone
      ),
      sites: Array.isArray(sourceReference.sites) ? sourceReference.sites : [],
    },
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

  const experienceStats = employment
    .map((e) => ({
      value: inferYears(e.period),
      unit: "years",
      label: e.appointment || "",
    }))
    .filter((s) => s.label);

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
    const endYear =
      end === "present" || end === "current"
        ? new Date().getFullYear()
        : parseInt(m[2], 10);
    return Math.max(1, endYear - parseInt(m[1], 10));
  }
  const y = period.match(/(\d+)\s*years?/i);
  return y ? Math.max(1, parseInt(y[1], 10)) : 1;
}
