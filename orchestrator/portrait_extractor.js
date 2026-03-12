/**
 * portrait_extractor
 * Extracts portrait photos from PPTX files via extraction microservice.
 */
"use strict";

import { extractPortrait as extractPortraitFromService } from "./extraction_client.js";

async function extractPortrait(pptxPath, outputPath) {
  console.log(`[portrait_extractor] Extracting portrait from: ${pptxPath}`);
  const savedPath = await extractPortraitFromService(pptxPath, outputPath);
  if (savedPath) {
    console.log(`[portrait_extractor] Saved: ${savedPath}`);
  } else {
    console.log("[portrait_extractor] No photo found in PPTX");
  }
  return savedPath;
}

export { extractPortrait };
