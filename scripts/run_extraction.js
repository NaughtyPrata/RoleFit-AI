"use strict";

import { readdirSync } from "fs";
import { resolve, join } from "path";
import { runExtractionPipeline } from "../orchestrator/pipeline.js";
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

  console.log(`\nCV Generator - Extraction Pipeline`);
  console.log(`CV:  ${pptxPath}`);
  console.log(`JD:  ${jdPath || "(none found)"}\n`);

  try {
    const tasks = [runExtractionPipeline(pptxPath)];

    if (jdPath) {
      tasks.push(
        extractJdText(jdPath).then((text) => {
          console.log(`\n--- JD Text Preview (first 300 chars) ---`);
          console.log(text.substring(0, 300));
          console.log(`--- (${text.length} total chars) ---\n`);
          return { jd_text: text, jd_file: jdPath };
        })
      );
    }

    const results = await Promise.all(tasks);

    const cvResult = results[0];
    const jdResult = results[1] || null;

    console.log(`\n=== Results ===`);
    console.log(`CV Profile ID: ${cvResult.master_profile_id}`);
    console.log(`Candidate:     ${cvResult.candidate_name}`);
    console.log(`Slides:        ${cvResult.slide_count}`);
    if (jdResult) {
      console.log(`JD extracted:  ${jdResult.jd_text.length} chars from ${jdResult.jd_file}`);
    }
  } catch (error) {
    console.error(`\nPipeline failed: ${error.message}`);
    process.exit(1);
  } finally {
    closeDb();
  }
}

main();
