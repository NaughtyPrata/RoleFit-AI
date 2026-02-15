/**
 * portrait_extractor
 * Extracts portrait photos from PPTX files via Python subprocess.
 */
"use strict";

import { execFile } from "child_process";
import { resolve } from "path";

const SCRIPT_PATH = resolve("scripts/effect_extract_portrait.py");
const VENV_PYTHON = resolve("venv/bin/python3");

function extractPortrait(pptxPath, outputPath) {
  return new Promise((resolve_, reject) => {
    console.log(`[portrait_extractor] Extracting portrait from: ${pptxPath}`);

    execFile(
      VENV_PYTHON,
      [SCRIPT_PATH, pptxPath, outputPath],
      { timeout: 15000 },
      (error, stdout, stderr) => {
        if (stderr) console.error(stderr);

        if (error) {
          reject(new Error(`Portrait extraction failed: ${error.message}`));
          return;
        }

        const output = stdout.trim();
        if (output.startsWith("OK:")) {
          console.log(`[portrait_extractor] Saved: ${output.slice(3)}`);
          resolve_(output.slice(3));
        } else {
          console.log("[portrait_extractor] No photo found in PPTX");
          resolve_(null);
        }
      }
    );
  });
}

export { extractPortrait };
