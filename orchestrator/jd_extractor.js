/**
 * jd_extractor
 * Extracts text from PDF job descriptions via extraction microservice.
 */
"use strict";

import { extractJdText as extractJdTextFromService } from "./extraction_client.js";

async function extractJdText(pdfPath) {
  console.log(`[jd_extractor] Extracting text from: ${pdfPath}`);
  const text = await extractJdTextFromService(pdfPath);
  console.log(`[jd_extractor] Extracted ${text.length} chars`);
  return text;
}

export { extractJdText };
