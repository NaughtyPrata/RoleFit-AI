"use strict";

import "dotenv/config";
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { runExtractionPipeline, runTailoringPipeline, runRewritePipeline } from "../orchestrator/pipeline.js";
import { extractJdText } from "../orchestrator/jd_extractor.js";
import { getLatestVariant, getVariant } from "../db/index.js";

let currentJob = null;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const UPLOAD_CV = path.join(ROOT, "uploads", "cv");
const UPLOAD_JD = path.join(ROOT, "uploads", "jd");
const UPLOAD_ROOT = path.join(ROOT, "uploads");

const ALLOWED = {
  cv: [".pptx"],
  jd: [".pdf"],
};

fs.mkdirSync(UPLOAD_CV, { recursive: true });
fs.mkdirSync(UPLOAD_JD, { recursive: true });

function clearDir(dir) {
  for (const f of fs.readdirSync(dir)) {
    fs.unlinkSync(path.join(dir, f));
  }
}

function saveTextFile(filename, content) {
  fs.writeFileSync(path.join(UPLOAD_ROOT, filename), content, "utf-8");
}

function clearFeedback() {
  const feedbackPath = path.join(UPLOAD_ROOT, "feedback.txt");
  if (fs.existsSync(feedbackPath)) fs.unlinkSync(feedbackPath);
}

const storage = multer.diskStorage({
  destination(req, file, cb) {
    const dir = file.fieldname === "cv" ? UPLOAD_CV : UPLOAD_JD;
    clearDir(dir);
    cb(null, dir);
  },
  filename(req, file, cb) {
    cb(null, file.originalname);
  },
});

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowed = ALLOWED[file.fieldname] || [];
  if (!allowed.includes(ext)) {
    return cb(new Error(`Invalid file type: ${ext}`));
  }
  cb(null, true);
}

const upload = multer({ storage, fileFilter });

const app = express();
app.use(express.json());

app.post(
  "/api/upload",
  upload.fields([
    { name: "cv", maxCount: 1 },
    { name: "jd", maxCount: 1 },
  ]),
  (req, res) => {
    const cvFile = req.files?.cv?.[0];
    const jdFile = req.files?.jd?.[0];
    const instructions = req.body?.instructions || "";

    saveTextFile("instructions.txt", instructions);
    clearFeedback();

    if (!cvFile || !jdFile) {
      return res.status(400).json({ ok: false, error: "Both CV (.pptx) and JD (.pdf) are required" });
    }

    currentJob = { status: "processing", step: "extraction", variant_id: null, error: null };
    res.json({ ok: true, status: "processing" });

    (async () => {
      try {
        currentJob.step = "extraction";
        const extraction = await runExtractionPipeline(cvFile.path);

        currentJob.step = "jd_parse";
        const jdText = await extractJdText(jdFile.path);

        currentJob.step = "tailoring";
        const tailoring = await runTailoringPipeline(extraction.master_profile_id, jdText);

        currentJob.step = "rewriting";
        await runRewritePipeline(tailoring.variant_id, instructions, "");

        currentJob = { status: "complete", step: null, variant_id: tailoring.variant_id, error: null };
        console.log(`[pipeline] Full pipeline complete. Variant: ${tailoring.variant_id}`);
      } catch (err) {
        currentJob = { status: "error", step: null, variant_id: null, error: err.message };
        console.error("[pipeline] Error:", err);
      }
    })();
  }
);

app.post("/api/regenerate", async (req, res) => {
  const feedback = req.body?.feedback || "";
  const variantId = req.body?.variant_id;
  saveTextFile("feedback.txt", feedback);

  if (!variantId) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }

  try {
    const instructions = fs.existsSync(path.join(UPLOAD_ROOT, "instructions.txt"))
      ? fs.readFileSync(path.join(UPLOAD_ROOT, "instructions.txt"), "utf-8")
      : "";
    const result = await runRewritePipeline(variantId, instructions, feedback);
    res.json({ ok: true, variant_json: result.variant_json, variant_id: variantId });
  } catch (err) {
    console.error("[regenerate] Error:", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/status", (req, res) => {
  if (!currentJob) {
    return res.json({ ok: true, status: "idle" });
  }
  res.json({ ok: true, ...currentJob });
});

app.get("/api/music", (req, res) => {
  const musicDir = path.join(ROOT, "music");
  if (!fs.existsSync(musicDir)) return res.json({ ok: true, files: [] });
  const files = fs.readdirSync(musicDir).filter((f) => f.toLowerCase().endsWith(".mid"));
  res.json({ ok: true, files });
});

app.get("/api/result", (req, res) => {
  const { variant_id } = req.query;
  if (!variant_id) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }
  const variant = getVariant(variant_id);
  if (!variant) {
    return res.status(404).json({ ok: false, error: "Variant not found" });
  }
  res.json({ ok: true, variant_id: variant.id, variant_json: variant.variant_json });
});

app.use((err, req, res, _next) => {
  if (err instanceof multer.MulterError || err.message?.startsWith("Invalid file type")) {
    return res.status(400).json({ ok: false, error: err.message });
  }
  res.status(500).json({ ok: false, error: "Internal server error" });
});

const PORT = parseInt(process.env.PORT || "5678", 10) + 1;
app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
