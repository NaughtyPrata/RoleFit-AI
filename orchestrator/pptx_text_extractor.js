/**
 * pptx_text_extractor
 * Extracts text directly from PPTX via Python (python-pptx). No images, no AI vision.
 * Returns transcriptions in slide_transcriber_output.schema.json format for profile_builder.
 */
"use strict";

import { execFile } from "child_process";
import { resolve } from "path";

const SCRIPT_PATH = resolve("scripts/effect_extract_pptx_text.py");
const VENV_PYTHON = resolve("venv/bin/python3");

function extractPptxText(pptxPath) {
  return new Promise((resolve_, reject) => {
    console.log(`[pptx_text_extractor] Extracting text from: ${pptxPath}`);

    execFile(
      VENV_PYTHON,
      [SCRIPT_PATH, pptxPath],
      { timeout: 30000, maxBuffer: 10 * 1024 * 1024 },
      (err, stdout, stderr) => {
        if (stderr) console.error(stderr);

        if (err) {
          reject(new Error(`PPTX text extraction failed: ${err.message}`));
          return;
        }

        try {
          const transcriptions = JSON.parse(stdout.trim());
          if (!Array.isArray(transcriptions)) {
            reject(new Error("PPTX text extraction did not return an array"));
            return;
          }
          resolve_(transcriptions);
        } catch (parseErr) {
          reject(new Error(`Failed to parse extraction output: ${parseErr.message}`));
        }
      }
    );
  });
}

export { extractPptxText };
