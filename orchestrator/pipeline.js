"use strict";

import { readFileSync, readdirSync } from "fs";
import { resolve, join } from "path";
import { loadRegistry, getAgent } from "./registry_loader.js";
import { executeAgent } from "./agent_executor.js";
import { convertPptxToImages } from "./pptx_converter.js";
import {
  insertMasterProfile,
  insertSlideExtraction,
  getMasterProfile,
  insertVariant,
} from "../db/index.js";
import { extractJdText } from "./jd_extractor.js";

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

  console.log("Step 4: Saving to database...");
  const masterProfileId = insertMasterProfile(
    candidateName,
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
  console.log(`Step 4 complete: Saved as profile ${masterProfileId}`);

  console.log("=== Extraction Pipeline Complete ===");
  console.log(`Candidate: ${candidateName}`);
  console.log(`Profile ID: ${masterProfileId}`);
  console.log(`Slides: ${transcriptionResults.length}`);

  return {
    master_profile_id: masterProfileId,
    candidate_name: candidateName,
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

export { runExtractionPipeline, runTailoringPipeline };
