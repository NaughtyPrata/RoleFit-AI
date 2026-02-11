"use strict";

import { execFile } from "child_process";
import { resolve } from "path";

const SCRIPT_PATH = resolve("scripts/extract_jd_text.py");
const VENV_PYTHON = resolve("venv/bin/python3");

function extractJdText(pdfPath) {
  return new Promise((resolve_, reject) => {
    console.log(`[jd_extractor] Extracting text from: ${pdfPath}`);

    execFile(
      VENV_PYTHON,
      [SCRIPT_PATH, pdfPath],
      { timeout: 30000 },
      (error, stdout, stderr) => {
        if (stderr) console.error(stderr);

        if (error) {
          reject(new Error(`JD extraction failed: ${error.message}`));
          return;
        }

        const text = stdout.trim();
        if (!text) {
          reject(new Error("JD extraction returned empty text"));
          return;
        }

        console.log(`[jd_extractor] Extracted ${text.length} chars`);
        resolve_(text);
      }
    );
  });
}

export { extractJdText };
