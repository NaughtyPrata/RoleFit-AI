/**
 * effect.run_extraction
 * CLI entry point that runs the full CV extraction and tailoring pipeline.
 */
"use strict";

import { readdirSync } from "fs";
import { resolve, join } from "path";
import {
  runExtractionPipeline,
  runTailoringPipeline,
} from "../orchestrator/pipeline.js";
import { extractJdText } from "../orchestrator/jd_extractor.js";
import { closeDb } from "../db/index.js";

const UPLOADS_CV_DIR = resolve("uploads/cv");
const UPLOADS_JD_DIR = resolve("uploads/jd");

function findFile(dir, extensions) {
  const files = readdirSync(dir).filter((f) =>
    extensions.some((ext) => f.toLowerCase().endsWith(ext))
  );

  if (files.length === 0) return null;

  if (files.length > 1) {
    console.log(`Multiple files found in ${dir}:`);
    files.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
    console.log(`Using: ${files[0]}`);
  }

  return join(dir, files[0]);
}

async function main() {
  const pptxPath = findFile(UPLOADS_CV_DIR, [".pptx"]);
  const jdPath = findFile(UPLOADS_JD_DIR, [".pdf"]);

  if (!pptxPath) {
    console.error("No PPTX files found in uploads/cv/");
    process.exit(1);
  }

  console.log(`\nCV Generator - Full Pipeline`);
  console.log(`CV:  ${pptxPath}`);
  console.log(`JD:  ${jdPath || "(none found)"}\n`);

  const startTime = Date.now();

  try {
    const jdTextPromise = jdPath
      ? extractJdText(jdPath)
      : Promise.resolve(null);

    const [cvResult, jdText] = await Promise.all([
      runExtractionPipeline(pptxPath),
      jdTextPromise,
    ]);

    console.log(`\n--- Extraction Results ---`);
    console.log(`CV Profile ID: ${cvResult.master_profile_id}`);
    console.log(`Candidate:     ${cvResult.candidate_name}`);
    console.log(`Slug:          ${cvResult.slug}`);
    console.log(`Slides:        ${cvResult.slide_count}`);

    if (jdText) {
      console.log(`JD extracted:  ${jdText.length} chars`);

      const tailoringResult = await runTailoringPipeline(
        cvResult.master_profile_id,
        jdText
      );

      console.log(`\n--- Tailoring Results ---`);
      console.log(`Variant ID:    ${tailoringResult.variant_id}`);
      console.log(`JD Role:       ${tailoringResult.jd_parse.role_title}`);
      console.log(
        `Mappings:      ${tailoringResult.fit_plan.mapping?.length || 0}`
      );
      console.log(
        `Risks:         ${tailoringResult.fit_plan.risks?.length || 0}`
      );
      console.log(
        `Deemphasis:    ${tailoringResult.fit_plan.deemphasis?.length || 0}`
      );
    } else {
      console.log("\nNo JD found — skipping tailoring pipeline.");
    }

    const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`\nTotal pipeline time: ${totalTime}s`);
  } catch (error) {
    console.error(`\nPipeline failed: ${error.message}`);
    process.exit(1);
  } finally {
    closeDb();
  }
}

main();
