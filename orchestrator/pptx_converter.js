/**
 * pptx_converter
 * LEGACY: Converts PPTX → PDF → JPG images via Python subprocess.
 *
 * This module is NOT currently used. The extraction pipeline now uses
 * pptx_text_extractor.js + effect_extract_pptx_text.py for direct text
 * extraction (faster, no LibreOffice/poppler required).
 *
 * KEPT FOR FUTURE USE: Use when you need the image-based flow, e.g. for
 * complex slide layouts, tables, or image-heavy CVs that python-pptx
 * text extraction may miss.
 *
 * To restore:
 * 1. In pipeline.js: Uncomment the LEGACY block and swap back to
 *    convertPptxToImages + slide_transcriber flow.
 * 2. Ensure LibreOffice (brew install libreoffice) and poppler
 *    (brew install poppler) are installed.
 *
 * Related: scripts/effect_convert_pptx_to_images.py
 */
"use strict";

import { execFile } from "child_process";
import { resolve } from "path";

const SCRIPT_PATH = resolve("scripts/effect_convert_pptx_to_images.py");
const VENV_PYTHON = resolve("venv/bin/python3");

function convertPptxToImages(pptxPath, outputDir, jobId) {
  return new Promise((resolve_, reject) => {
    const args = [SCRIPT_PATH, pptxPath, outputDir];

    console.log(`[pptx_converter] Converting: ${pptxPath}`);

    execFile(
      VENV_PYTHON,
      args,
      { timeout: 120000 },
      (error, stdout, stderr) => {
        if (stdout) console.log(stdout);
        if (stderr) console.error(stderr);

        if (error) {
          reject(
            new Error(`PPTX conversion failed: ${error.message}`)
          );
          return;
        }

        const lines = stdout.split("\n");
        const successLine = lines.find((l) => l.includes("Success"));

        if (!successLine) {
          reject(new Error("PPTX conversion did not report success"));
          return;
        }

        const slideCountMatch = stdout.match(/Slides:\s*(\d+)/);
        const outputMatch = stdout.match(/Output:\s*(.+)/);

        resolve_({
          success: true,
          job_id: jobId,
          slide_count: slideCountMatch
            ? parseInt(slideCountMatch[1], 10)
            : 0,
          output_dir: outputMatch ? outputMatch[1].trim() : outputDir,
        });
      }
    );
  });
}

export { convertPptxToImages };
