/**
 * extraction_client
 * HTTP client for the extraction microservice.
 * Replaces direct Python subprocess calls for scalability.
 */
"use strict";

import { basename, dirname } from "path";
import { mkdir, readFile, writeFile } from "fs/promises";

const BASE_URL = process.env.EXTRACTION_SERVICE_URL || "http://localhost:9000";

async function postFile(endpoint, filePath, fieldName = "file") {
  const buffer = await readFile(filePath);
  const form = new FormData();
  form.append(fieldName, new Blob([buffer]), basename(filePath));

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Extraction service error (${res.status}): ${errText}`);
  }

  return res;
}

export async function extractJdText(pdfPath) {
  const res = await postFile("/extract/jd", pdfPath);
  const data = await res.json();
  if (!data.text) {
    throw new Error("JD extraction returned empty text");
  }
  return data.text;
}

export async function extractPptxText(pptxPath) {
  const res = await postFile("/extract/pptx-text", pptxPath);
  const data = await res.json();
  if (!Array.isArray(data.transcriptions)) {
    throw new Error("PPTX text extraction did not return an array");
  }
  return data.transcriptions;
}

export async function extractPortrait(pptxPath, outputPath) {
  const res = await postFile("/extract/portrait", pptxPath);
  const data = await res.json();
  if (!data.found || !data.image_base64) {
    return null;
  }
  const buffer = Buffer.from(data.image_base64, "base64");
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, buffer);
  return outputPath;
}

export async function savePortraitBase64(portraitBase64, outputPath) {
  if (!portraitBase64) return null;
  const buffer = Buffer.from(portraitBase64, "base64");
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, buffer);
  return outputPath;
}

/**
 * Extract text and portrait from PPTX in one request (single parse, faster).
 * Returns { transcriptions, portraitBase64 } where portraitBase64 is set if portrait was found.
 * Caller saves portrait to portraitPath after getting slug from profile.
 */
export async function extractPptxFull(pptxPath) {
  const res = await postFile("/extract/pptx-full", pptxPath);
  const data = await res.json();
  if (!Array.isArray(data.transcriptions)) {
    throw new Error("PPTX full extraction did not return transcriptions array");
  }

  const portraitBase64 =
    data.portrait?.found && data.portrait?.image_base64
      ? data.portrait.image_base64
      : null;

  return { transcriptions: data.transcriptions, portraitBase64 };
}

export async function extractDocx24014(docxPath) {
  const res = await postFile("/extract/docx-24014", docxPath);
  const data = await res.json();
  if (!data || typeof data.data !== "object") {
    throw new Error("DOCX extraction did not return structured 24014 data");
  }
  return data.data;
}
