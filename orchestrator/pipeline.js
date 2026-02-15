/**
 * pipeline
 * Orchestrates extraction, tailoring, rewriting, and review pipelines for CV generation.
 */
"use strict";

import { readFileSync, readdirSync, renameSync, existsSync, mkdirSync } from "fs";
import { resolve, join } from "path";
import { loadRegistry, getAgent } from "./registry_loader.js";
import { executeAgent, fixProjectHighlights, checkConstraints, loadSchema } from "./agent_executor.js";
import { convertPptxToImages } from "./pptx_converter.js";
import {
  insertMasterProfile,
  insertSlideExtraction,
  getMasterProfile,
  insertVariant,
  getVariant,
  updateVariantJson,
  getLatestVariant,
  updateMasterProfilePaths,
  updateSlideImagePaths,
} from "../db/index.js";
import { extractJdText } from "./jd_extractor.js";
import { generateSlug } from "./slug.js";
import { extractPortrait } from "./portrait_extractor.js";

const PORTRAITS_DIR = resolve("portraits");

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

async function runExtractionPipeline(pptxPath) {
  console.log("=== Extraction Pipeline Started ===");
  console.log(`Input: ${pptxPath}`);

  const registry = loadRegistry();

  const jobId = `job_${Date.now()}`;
  const conversionResult = await convertPptxToImages(
    pptxPath,
    IMAGES_BASE_DIR,
    jobId
  );
  console.log(
    `Step 1 complete: ${conversionResult.slide_count} slides extracted`
  );

  const slideImages = getSlideImages(conversionResult.output_dir);
  const slideTranscriberAgent = getAgent(registry, "slide_transcriber");

  console.log(`Step 2: Transcribing ${slideImages.length} slides...`);
  const transcriptionResults = await Promise.all(
    slideImages.map((imagePath, index) => {
      const slideNumber = index + 1;
      const imageBase64 = readImageAsBase64(imagePath);

      return executeAgent(slideTranscriberAgent, {
        slide_number: slideNumber,
        image_base64: imageBase64,
      }).then((result) => ({
        ...result,
        slideNumber,
        imagePath,
      }));
    })
  );
  console.log(`Step 2 complete: ${transcriptionResults.length} slides transcribed`);

  const transcriptions = transcriptionResults.map((r) => r.data);

  console.log("Step 3: Building master profile...");
  const profileBuilderAgent = getAgent(registry, "profile_builder");
  const profileResult = await executeAgent(profileBuilderAgent, {
    transcriptions,
  });
  console.log("Step 3 complete: Master profile built");

  const masterProfile = profileResult.data;
  const candidateName = masterProfile.candidate?.full_name || "Unknown";
  const slug = generateSlug(candidateName);

  console.log("Step 4: Saving to database...");
  const masterProfileId = insertMasterProfile(
    candidateName,
    slug,
    pptxPath,
    masterProfile,
    masterProfile.evidence_index || []
  );

  for (const result of transcriptionResults) {
    insertSlideExtraction(
      masterProfileId,
      result.slideNumber,
      result.imagePath,
      result.data
    );
  }
  console.log(`Step 4 complete: Saved as profile ${masterProfileId} (${slug})`);

  console.log("Step 5: Post-processing (rename + portrait)...");
  const oldDir = conversionResult.output_dir;
  const newDir = join(IMAGES_BASE_DIR, slug);
  if (oldDir !== newDir && existsSync(oldDir)) {
    if (existsSync(newDir)) {
      console.log(`[rename] Target dir already exists: ${newDir}`);
    } else {
      renameSync(oldDir, newDir);
      updateSlideImagePaths(masterProfileId, oldDir, newDir);
      console.log(`  Renamed slides: ${oldDir} -> ${newDir}`);
    }
  }

  if (!existsSync(PORTRAITS_DIR)) mkdirSync(PORTRAITS_DIR, { recursive: true });
  const portraitPath = join(PORTRAITS_DIR, `${slug}.jpg`);
  const savedPortrait = await extractPortrait(pptxPath, portraitPath);
  if (savedPortrait) {
    updateMasterProfilePaths(masterProfileId, slug, portraitPath);
  }
  console.log("Step 5 complete");

  console.log("=== Extraction Pipeline Complete ===");
  console.log(`Candidate: ${candidateName}`);
  console.log(`Slug:       ${slug}`);
  console.log(`Profile ID: ${masterProfileId}`);
  console.log(`Slides:     ${transcriptionResults.length}`);
  console.log(`Portrait:   ${savedPortrait || "(none)"}`);

  return {
    master_profile_id: masterProfileId,
    candidate_name: candidateName,
    slug,
    slide_count: transcriptionResults.length,
    agent_logs: transcriptionResults.map((r) => r.meta),
  };
}

async function runTailoringPipeline(masterProfileId, jdText) {
  console.log("=== Tailoring Pipeline Started ===");

  const registry = loadRegistry();

  console.log("Step 1: Parsing JD...");
  const jdParserAgent = getAgent(registry, "jd_parser");
  const jdParseResult = await executeAgent(jdParserAgent, {
    jd_text: jdText,
  });
  console.log("Step 1 complete: JD parsed");

  const profile = getMasterProfile(masterProfileId);
  if (!profile) {
    throw new Error(`Master profile not found: ${masterProfileId}`);
  }

  console.log("Step 2: Creating fit plan...");
  const fitPlannerAgent = getAgent(registry, "fit_planner");
  const fitPlanResult = await executeAgent(fitPlannerAgent, {
    master_profile: profile.profile_json,
    jd_parse: jdParseResult.data,
  });
  console.log("Step 2 complete: Fit plan created");

  console.log("Step 3: Saving to database...");
  const variantId = insertVariant(
    masterProfileId,
    jdText,
    jdParseResult.data,
    fitPlanResult.data
  );
  console.log(`Step 3 complete: Saved as variant ${variantId}`);

  console.log("=== Tailoring Pipeline Complete ===");
  console.log(`Variant ID: ${variantId}`);
  console.log(`Risks: ${fitPlanResult.data.risks?.length || 0}`);
  console.log(`Mappings: ${fitPlanResult.data.mapping?.length || 0}`);

  return {
    variant_id: variantId,
    jd_parse: jdParseResult.data,
    fit_plan: fitPlanResult.data,
    agent_logs: [jdParseResult.meta, fitPlanResult.meta],
  };
}

async function runRewritePipeline(variantId, instructions = "", feedback = "", previousCv = null) {
  console.log("=== Rewrite Pipeline Started ===");

  const registry = loadRegistry();
  const variant = getVariant(variantId);
  if (!variant) throw new Error(`Variant not found: ${variantId}`);

  const profile = getMasterProfile(variant.master_profile_id);
  if (!profile) throw new Error(`Master profile not found: ${variant.master_profile_id}`);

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

  console.log("Step 2: Fixing project highlight lengths via Groq...");
  const schema = loadSchema("schemas/cv_rewriter_output.schema.json");
  let finalData = await fixProjectHighlights(rewriteResult.data, schema);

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
  { id: "cv_reviewer_narrative", label: "Narrative", model_label: "Claude Opus" },
  { id: "cv_reviewer_accuracy", label: "Accuracy", model_label: "Gemini 2.5" },
];

async function runReviewPipeline(variantId) {
  console.log("=== Review Pipeline Started (parallel) ===");

  const registry = loadRegistry();
  const variant = getVariant(variantId);
  if (!variant) throw new Error(`Variant not found: ${variantId}`);

  const profile = getMasterProfile(variant.master_profile_id);
  if (!profile) throw new Error(`Master profile not found: ${variant.master_profile_id}`);

  const results = await Promise.all(
    REVIEWERS.map(async (r) => {
      const agent = getAgent(registry, r.id);
      const inputData = {
        cv_json: variant.variant_json,
        jd_text: variant.jd_text,
      };
      if (r.id === "cv_reviewer_accuracy") {
        inputData.master_profile = profile.profile_json;
      }
      try {
        const result = await executeAgent(agent, inputData);
        console.log(`[review] ${r.label} (${r.model_label}): ${result.data.score}/100`);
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

export { runExtractionPipeline, runTailoringPipeline, runRewritePipeline, runReviewPipeline };
