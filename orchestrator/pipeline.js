/**
 * pipeline
 * Orchestrates extraction, tailoring, rewriting, and review pipelines for CV generation.
 */
"use strict";

import { resolve, join, extname } from "path";
import { loadRegistry, getAgent } from "./registry_loader.js";
import {
  executeAgent,
  fixOverflowFields,
  loadSchema,
} from "./agent_executor.js";
import {
  insertMasterProfile,
  insertSlideExtraction,
  getMasterProfile,
  insertVariant,
  getVariant,
  updateVariantJson,
  getLatestVariant,
  updateMasterProfilePaths,
} from "../db/index.js";
import { to24014ReviewableFormat } from "./format_24014_assembler.js";
import { generateSlug } from "./slug.js";
import {
  extractDocx24014,
  extractPptxFull,
  savePortraitBase64,
} from "./extraction_client.js";

const PORTRAITS_DIR = resolve("portraits");

// =============================================================================
// LEGACY: PPTX → Images → AI Vision extraction (commented out for future use)
// =============================================================================
// The previous extraction flow converted PPTX to PDF to JPG images, then used
// the slide_transcriber AI agent (vision) to transcribe each slide image.
// Use when: you need better handling of complex layouts, tables, or image-heavy
// slides that python-pptx text extraction may miss.
//
// To restore:
// 1. Uncomment the block below and comment out the Python text extractor block.
// 2. Uncomment import: convertPptxToImages from "./pptx_converter.js"
// 3. Uncomment imports: readFileSync, readdirSync, renameSync; updateSlideImagePaths
// 4. Ensure pptx_converter.js is active (see that file for legacy reference).
//
// Related files:
//   - orchestrator/pptx_converter.js (calls effect_convert_pptx_to_images.py)
//   - scripts/effect_convert_pptx_to_images.py (PPTX→PDF→JPG via LibreOffice + poppler)
//   - agents/registry.yaml: slide_transcriber (vision model)
//   - prompts/slide_transcriber.md
// =============================================================================
/*
import { readFileSync, readdirSync, renameSync } from "fs";
import { convertPptxToImages } from "./pptx_converter.js";
import { updateSlideImagePaths } from "../db/index.js";

const IMAGES_BASE_DIR = resolve("images/slides");

function readImageAsBase64(imagePath) {
  const buffer = readFileSync(imagePath);
  return buffer.toString("base64");
}

function getSlideImages(outputDir) {
  const files = readdirSync(outputDir)
    .filter((f) => f.endsWith(".jpg"))
    .sort();
  return files.map((f) => join(outputDir, f));
}

async function runExtractionPipelineLegacy(pptxPath) {
  const registry = loadRegistry();
  const jobId = `job_${Date.now()}`;
  const conversionResult = await convertPptxToImages(pptxPath, IMAGES_BASE_DIR, jobId);
  const slideImages = getSlideImages(conversionResult.output_dir);
  const slideTranscriberAgent = getAgent(registry, "slide_transcriber");
  const transcriptionResults = await Promise.all(
    slideImages.map((imagePath, index) => {
      const slideNumber = index + 1;
      const imageBase64 = readImageAsBase64(imagePath);
      return executeAgent(slideTranscriberAgent, {
        slide_number: slideNumber,
        image_base64: imageBase64,
      }).then((result) => ({ ...result, slideNumber, imagePath }));
    })
  );
  const transcriptions = transcriptionResults.map((r) => r.data);
  const profileBuilderAgent = getAgent(registry, "profile_builder");
  const profileResult = await executeAgent(profileBuilderAgent, { transcriptions });
  const masterProfile = profileResult.data;
  const candidateName = masterProfile.candidate?.full_name || "Unknown";
  const slug = generateSlug(candidateName);
  const masterProfileId = insertMasterProfile(
    candidateName, slug, pptxPath, masterProfile, masterProfile.evidence_index || []
  );
  for (const result of transcriptionResults) {
    insertSlideExtraction(masterProfileId, result.slideNumber, result.imagePath, result.data);
  }
  const oldDir = conversionResult.output_dir;
  const newDir = join(IMAGES_BASE_DIR, slug);
  if (oldDir !== newDir && existsSync(oldDir) && !existsSync(newDir)) {
    renameSync(oldDir, newDir);
    updateSlideImagePaths(masterProfileId, oldDir, newDir);
  }
  if (!existsSync(PORTRAITS_DIR)) mkdirSync(PORTRAITS_DIR, { recursive: true });
  const portraitPath = join(PORTRAITS_DIR, `${slug}.jpg`);
  const savedPortrait = await extractPortrait(pptxPath, portraitPath);
  if (savedPortrait) {
    updateMasterProfilePaths(masterProfileId, slug, portraitPath, newDir);
  }
  return {
    master_profile_id: masterProfileId,
    candidate_name: candidateName,
    slug,
    slide_count: transcriptionResults.length,
    agent_logs: transcriptionResults.map((r) => r.meta),
  };
}
*/
// =============================================================================

async function runExtractionPipeline(pptxPath) {
  const inputExt = extname(pptxPath).toLowerCase();
  if (inputExt === ".docx") {
    return runDocxExtractionPipeline(pptxPath);
  }

  console.log("=== Extraction Pipeline Started (Python text extractor) ===");
  console.log(`Input: ${pptxPath}`);

  const registry = loadRegistry();

  console.log(
    "Step 1: Extracting text + portrait from PPTX (single request)..."
  );
  const { transcriptions, portraitBase64 } = await extractPptxFull(pptxPath);
  console.log(`Step 1 complete: ${transcriptions.length} slides extracted`);

  console.log("Step 2: Building master profile...");
  const profileBuilderAgent = getAgent(registry, "profile_builder");
  const profileResult = await executeAgent(profileBuilderAgent, {
    transcriptions,
  });
  console.log("Step 2 complete: Master profile built");

  const masterProfile = profileResult.data;
  const candidateName = masterProfile.candidate?.full_name || "Unknown";
  const slug = generateSlug(candidateName);

  console.log("Step 3: Saving to database...");
  const masterProfileId = insertMasterProfile(
    candidateName,
    slug,
    pptxPath,
    masterProfile,
    masterProfile.evidence_index || []
  );

  for (const trans of transcriptions) {
    insertSlideExtraction(
      masterProfileId,
      trans.slide_number,
      "", // No slide image path for text extraction
      trans
    );
  }
  console.log(`Step 3 complete: Saved as profile ${masterProfileId} (${slug})`);

  console.log("Step 4: Saving portrait...");
  const portraitPath = join(PORTRAITS_DIR, `${slug}.jpg`);
  const savedPortrait = await savePortraitBase64(portraitBase64, portraitPath);
  if (savedPortrait) {
    updateMasterProfilePaths(masterProfileId, slug, portraitPath);
  }
  console.log("Step 4 complete");

  console.log("=== Extraction Pipeline Complete ===");
  console.log(`Candidate: ${candidateName}`);
  console.log(`Slug:       ${slug}`);
  console.log(`Profile ID: ${masterProfileId}`);
  console.log(`Slides:     ${transcriptions.length}`);
  console.log(`Portrait:   ${savedPortrait || "(none)"}`);

  return {
    master_profile_id: masterProfileId,
    candidate_name: candidateName,
    slug,
    slide_count: transcriptions.length,
    agent_logs: [],
  };
}

function toLineWithEvidence(text) {
  return {
    text: (text || "").trim(),
    evidence: [],
  };
}

function mapDocx24014ToMasterProfile(docx24014) {
  const pp = docx24014.personal_particulars || {};
  const profileSection = docx24014.profile || {};
  const education = Array.isArray(docx24014.education)
    ? docx24014.education
    : [];
  const employment = Array.isArray(docx24014.employment)
    ? docx24014.employment
    : [];
  const technical = Array.isArray(docx24014.technical_experience)
    ? docx24014.technical_experience
    : [];
  const reference = docx24014.reference || {};

  const skillItems = [];
  for (const cat of technical) {
    for (const bullet of cat.bullets || []) {
      const label = String(bullet || "")
        .replace(/\s*[–-]\s*\d+(?:\.\d+)?\s*years?.*$/i, "")
        .trim();
      if (!label) continue;
      skillItems.push({ label, category: "other", evidence: [] });
    }
  }

  const projects = (profileSection.notable_projects || []).map((p) => ({
    name: p.name || "Project",
    domain: "",
    bullets: p.description ? [toLineWithEvidence(p.description)] : [],
  }));

  return {
    candidate: {
      full_name: pp.name_of_staff || "Unknown",
      primary_title: pp.designation || "",
      email: reference.email || "",
      phone: reference.phone || "",
      location: pp.country_of_residence || "",
      links: [],
    },
    summary: profileSection.narrative
      ? [toLineWithEvidence(profileSection.narrative)]
      : [],
    skills: {
      skill_items: skillItems,
    },
    experience: employment.map((e) => ({
      role:
        String(e.appointment || "")
          .split(/[–-]|\/|,/)[0]
          ?.trim() || "",
      organization: String(e.appointment || "")
        .split(/[–-]|\/|,/)
        .slice(1)
        .join(" ")
        .trim(),
      dates: e.period || "",
      context: "",
      highlights: (Array.isArray(e.responsibilities) ? e.responsibilities : [])
        .filter(Boolean)
        .map((x) => toLineWithEvidence(String(x))),
    })),
    education: education.map((e) => ({
      label: e.discipline || "",
      institution: e.institution || "",
      year: e.period || "",
      evidence: [],
    })),
    certifications: [],
    projects,
    evidence_index: [],
    source_24014: docx24014,
  };
}

async function runDocxExtractionPipeline(docxPath) {
  console.log("=== Extraction Pipeline Started (DOCX 24014 extractor) ===");
  console.log(`Input: ${docxPath}`);

  const docx24014 = await extractDocx24014(docxPath);
  const masterProfile = mapDocx24014ToMasterProfile(docx24014);
  const candidateName =
    docx24014.personal_particulars?.name_of_staff ||
    masterProfile.candidate?.full_name ||
    "Unknown";
  const slug = generateSlug(candidateName);

  const masterProfileId = insertMasterProfile(
    candidateName,
    slug,
    docxPath,
    masterProfile,
    []
  );

  console.log("=== DOCX Extraction Complete ===");
  console.log(`Candidate: ${candidateName}`);
  console.log(`Slug:       ${slug}`);
  console.log(`Profile ID: ${masterProfileId}`);

  return {
    master_profile_id: masterProfileId,
    candidate_name: candidateName,
    slug,
    slide_count: 0,
    agent_logs: [],
  };
}

/**
 * Parse JD text only. Used to overlap with extraction.
 */
async function runJdParseOnly(jdText) {
  const registry = loadRegistry();
  const jdParserAgent = getAgent(registry, "jd_parser");
  return executeAgent(jdParserAgent, { jd_text: jdText });
}

/**
 * Create fit plan from profile + jd_parse. Call after extraction and jd_parse complete.
 */
async function runFitPlanOnly(masterProfileId, jdParseData) {
  const registry = loadRegistry();
  const profile = getMasterProfile(masterProfileId);
  if (!profile) {
    throw new Error(`Master profile not found: ${masterProfileId}`);
  }
  const fitPlannerAgent = getAgent(registry, "fit_planner");
  return executeAgent(fitPlannerAgent, {
    master_profile: profile.profile_json,
    jd_parse: jdParseData,
  });
}

async function runTailoringPipeline(masterProfileId, jdText, jdParseResult = null) {
  console.log("=== Tailoring Pipeline Started ===");

  let jdParse;
  let jdParseMeta;
  if (jdParseResult) {
    jdParse = jdParseResult.data;
    jdParseMeta = jdParseResult.meta;
  } else {
    const res = await runJdParseOnly(jdText);
    jdParse = res.data;
    jdParseMeta = res.meta;
  }

  console.log("Creating fit plan...");
  const fitPlanResult = await runFitPlanOnly(masterProfileId, jdParse);
  console.log("Step complete: Fit plan created");

  const variantId = insertVariant(
    masterProfileId,
    jdText,
    jdParse,
    fitPlanResult.data
  );
  console.log(`Saved as variant ${variantId}`);

  console.log("=== Tailoring Pipeline Complete ===");
  console.log(`Variant ID: ${variantId}`);
  console.log(`Risks: ${fitPlanResult.data.risks?.length || 0}`);
  console.log(`Mappings: ${fitPlanResult.data.mapping?.length || 0}`);

  return {
    variant_id: variantId,
    jd_parse: jdParse,
    fit_plan: fitPlanResult.data,
    agent_logs: [jdParseMeta, fitPlanResult.meta],
  };
}

async function runRewritePipeline(
  variantId,
  instructions = "",
  feedback = "",
  previousCv = null
) {
  console.log("=== Rewrite Pipeline Started ===");

  const registry = loadRegistry();
  const variant = getVariant(variantId);
  if (!variant) throw new Error(`Variant not found: ${variantId}`);

  const profile = getMasterProfile(variant.master_profile_id);
  if (!profile)
    throw new Error(`Master profile not found: ${variant.master_profile_id}`);

  console.log("Step 1: Calling CV Rewriter agent...");
  const rewriterAgent = getAgent(registry, "cv_rewriter");
  const inputData = {
    master_profile: profile.profile_json,
    fit_plan: variant.fit_plan_json,
    instructions,
    feedback,
  };
  if (previousCv) inputData.previous_cv = previousCv;
  const rewriteResult = await executeAgent(rewriterAgent, inputData);
  console.log("Step 1 complete: CV content rewritten");

  console.log("Step 2: Fixing overflow fields via Groq...");
  const schema = loadSchema("schemas/cv_rewriter_output.schema.json");
  let finalData = await fixOverflowFields(rewriteResult.data, schema);

  console.log("Step 3: Saving rewritten content...");
  updateVariantJson(variantId, finalData);
  console.log("Step 3 complete: variant_json updated");

  console.log("=== Rewrite Pipeline Complete ===");
  return {
    variant_id: variantId,
    variant_json: finalData,
    agent_logs: [rewriteResult.meta],
  };
}

const REVIEWERS = [
  { id: "cv_reviewer_relevance", label: "Relevance", model_label: "GPT-5.2" },
  {
    id: "cv_reviewer_narrative",
    label: "Narrative",
    model_label: "Claude Opus",
  },
  { id: "cv_reviewer_accuracy", label: "Accuracy", model_label: "Gemini 2.5" },
];

async function runReviewPipeline(variantId) {
  console.log("=== Review Pipeline Started (parallel) ===");

  const registry = loadRegistry();
  const variant = getVariant(variantId);
  if (!variant) throw new Error(`Variant not found: ${variantId}`);

  const profile = getMasterProfile(variant.master_profile_id);
  if (!profile)
    throw new Error(`Master profile not found: ${variant.master_profile_id}`);

  const cvJson =
    variant.variant_json?.format === "24014"
      ? to24014ReviewableFormat(variant.variant_json)
      : variant.variant_json;

  const results = await Promise.all(
    REVIEWERS.map(async (r) => {
      const agent = getAgent(registry, r.id);
      const inputData = {
        cv_json: cvJson,
        jd_text: variant.jd_text,
      };
      if (r.id === "cv_reviewer_accuracy") {
        inputData.master_profile = profile.profile_json;
      }
      try {
        const result = await executeAgent(agent, inputData);
        console.log(
          `[review] ${r.label} (${r.model_label}): ${result.data.score}/100`
        );
        return {
          score: result.data.score,
          label: r.label,
          model: r.model_label,
          focus: result.data.verdict,
          strengths: result.data.strengths,
          weaknesses: result.data.weaknesses,
        };
      } catch (err) {
        console.error(`[review] ${r.label} failed:`, err.message);
        return {
          score: 0,
          label: r.label,
          model: r.model_label,
          focus: `Review failed: ${err.message}`,
          strengths: [],
          weaknesses: [],
        };
      }
    })
  );

  console.log("=== Review Pipeline Complete ===");
  return results;
}

/**
 * Run the 24014 rewriter agent to produce achievement-focused narrative content.
 * Used before assemble24014 when building from PPTX (no DOCX source).
 */
async function run24014RewriterPipeline(variantId) {
  const registry = loadRegistry();
  const variant = getVariant(variantId);
  if (!variant) throw new Error(`Variant not found: ${variantId}`);

  const profile = getMasterProfile(variant.master_profile_id);
  if (!profile)
    throw new Error(`Master profile not found: ${variant.master_profile_id}`);

  // Skip if we have DOCX source — it already has good content
  if (profile.profile_json?.source_24014?.format === "24014") {
    return null;
  }

  const agent = getAgent(registry, "cv_24014_rewriter");
  const result = await executeAgent(agent, {
    master_profile: profile.profile_json,
    jd_parse: variant.jd_parse_json,
    fit_plan: variant.fit_plan_json,
  });
  return result.data;
}

async function run24014FeedbackPipeline(variantId, feedback) {
  console.log("=== 24014 Feedback Pipeline Started ===");

  const registry = loadRegistry();
  const variant = getVariant(variantId);
  if (!variant) throw new Error(`Variant not found: ${variantId}`);
  if (variant.variant_json?.format !== "24014") {
    throw new Error(`Variant ${variantId} is not 24014 format`);
  }

  const profile = getMasterProfile(variant.master_profile_id);
  if (!profile)
    throw new Error(`Master profile not found: ${variant.master_profile_id}`);

  // Agent: cv_24014_feedback | Model: anthropic/claude-sonnet-4 | Called from: run24014FeedbackPipeline (orchestrator/pipeline.js)
  const agent = getAgent(registry, "cv_24014_feedback");
  const inputData = {
    current_24014: variant.variant_json,
    feedback: feedback || "",
    master_profile: profile.profile_json,
  };
  const result = await executeAgent(agent, inputData);
  const updated = { ...result.data, format: "24014" };
  updateVariantJson(variantId, updated);

  console.log("=== 24014 Feedback Pipeline Complete ===");
  return { variant_id: variantId, variant_json: updated };
}

export {
  runExtractionPipeline,
  runJdParseOnly,
  runTailoringPipeline,
  runRewritePipeline,
  runReviewPipeline,
  run24014RewriterPipeline,
  run24014FeedbackPipeline,
};
