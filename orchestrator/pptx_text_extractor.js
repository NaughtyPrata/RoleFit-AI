/**
 * pptx_text_extractor
 * Extracts text directly from PPTX via extraction microservice.
 * Returns transcriptions in slide_transcriber_output.schema.json format for profile_builder.
 */
"use strict";

import { extractPptxText as extractPptxTextFromService } from "./extraction_client.js";

async function extractPptxText(pptxPath) {
  console.log(`[pptx_text_extractor] Extracting text from: ${pptxPath}`);
  return extractPptxTextFromService(pptxPath);
}

export { extractPptxText };
