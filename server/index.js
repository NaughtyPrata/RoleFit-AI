/**
 * server/index
 * Express API server handling file uploads, pipeline execution, and CV data endpoints.
 */
"use strict";

import "dotenv/config";
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { log, SEVERITY } from "./error.js";
import {
  assemble24014,
} from "../orchestrator/format_24014_assembler.js";
import {
  runExtractionPipeline,
  runJdParseOnly,
  runTailoringPipeline,
  runRewritePipeline,
  runReviewPipeline,
  run24014RewriterPipeline,
  run24014FeedbackPipeline,
} from "../orchestrator/pipeline.js";
import { extractJdText } from "../orchestrator/jd_extractor.js";
import { extractDocx24014 } from "../orchestrator/extraction_client.js";
import { buildCvDocx, build24014Docx } from "../orchestrator/word_export.js";
import {
  getLatestVariant,
  getVariant,
  getMasterProfile,
  generateTracker,
  lookupTracker,
  updateVariantJson,
} from "../db/index.js";

let currentJob = null;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const UPLOAD_CV = path.join(ROOT, "uploads", "cv");
const UPLOAD_CV_DOCX = path.join(ROOT, "uploads", "cv_docx");
const UPLOAD_JD = path.join(ROOT, "uploads", "jd");
const UPLOAD_ROOT = path.join(ROOT, "uploads");

const ALLOWED = {
  cv: [".pptx"],
  cv_docx: [".docx"],
  jd: [".pdf"],
};

fs.mkdirSync(UPLOAD_CV, { recursive: true });
fs.mkdirSync(UPLOAD_CV_DOCX, { recursive: true });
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
    let dir = UPLOAD_JD;
    if (file.fieldname === "cv") dir = UPLOAD_CV;
    if (file.fieldname === "cv_docx") dir = UPLOAD_CV_DOCX;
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
    { name: "cv_docx", maxCount: 1 },
    { name: "jd", maxCount: 1 },
  ]),
  (req, res) => {
    const cvFile = req.files?.cv?.[0];
    const cvDocxFile = req.files?.cv_docx?.[0];
    const jdFile = req.files?.jd?.[0];
    const instructions = req.body?.instructions || "";
    const gender = req.body?.gender || "female";
    const format = req.body?.format || "standard";
    const manualInput = {
      gender: req.body?.gender || "female",
      years_of_experience: req.body?.years_of_experience || "",
      citizenship: req.body?.citizenship || "",
      country_of_residence: req.body?.country_of_residence || "",
      email: req.body?.email || "",
      phone: req.body?.phone || "",
    };

    saveTextFile("instructions.txt", instructions);
    saveTextFile("gender.txt", gender);
    saveTextFile("format.txt", format);
    if (format === "24014") {
      saveTextFile("manual_input.json", JSON.stringify(manualInput));
    }
    clearFeedback();

    if (!cvFile || !jdFile) {
      return res.status(400).json({
        ok: false,
        error: "Both CV (.pptx) and JD (.pdf) are required",
      });
    }

    currentJob = {
      status: "processing",
      step: "extraction",
      variant_id: null,
      error: null,
      format,
    };
    res.json({ ok: true, status: "processing", format });

    (async () => {
      const pipelineStart = Date.now();
      const timer = (label, start) =>
        log(
          "pipeline",
          `${label}: ${((Date.now() - start) / 1000).toFixed(1)}s`,
          null,
          SEVERITY.INFO
        );
      try {
        currentJob.step = "extraction+jd_parse";
        let t = Date.now();
        const jdText = await extractJdText(jdFile.path);
        const [extraction, jdParseResult] = await Promise.all([
          runExtractionPipeline(cvFile.path),
          runJdParseOnly(jdText),
        ]);
        timer("extraction+jd_parse", t);

        currentJob.step = "tailoring";
        t = Date.now();
        const tailoring = await runTailoringPipeline(
          extraction.master_profile_id,
          jdText,
          jdParseResult
        );
        timer("tailoring", t);

        if (format === "24014") {
          currentJob.step = "rewriting";
          t = Date.now();
          const variant = getVariant(tailoring.variant_id);
          const profile = getMasterProfile(variant.master_profile_id);
          if (cvDocxFile?.path) {
            const docx24014 = await extractDocx24014(cvDocxFile.path);
            profile.profile_json = {
              ...profile.profile_json,
              source_24014: docx24014,
            };
          }
          const rewriterOutput = await run24014RewriterPipeline(
            tailoring.variant_id
          );
          timer("rewriting", t);

          currentJob.step = "assembling";
          t = Date.now();
          const assembled = assemble24014({
            profile: profile.profile_json,
            fitPlan: variant.fit_plan_json,
            jdParse: variant.jd_parse_json,
            manualInput,
            rewriterOutput,
          });
          updateVariantJson(tailoring.variant_id, assembled);
          timer("assembling", t);

          currentJob.step = "judging";
          t = Date.now();
          const scores = await runReviewPipeline(tailoring.variant_id);
          timer("judging", t);

          currentJob = {
            status: "complete",
            step: null,
            variant_id: tailoring.variant_id,
            scores,
            format: "24014",
            error: null,
          };
        } else {
          currentJob.step = "rewriting";
          t = Date.now();
          const genderInstruction =
            gender === "male"
              ? "The candidate is male. Use he/him pronouns."
              : "The candidate is female. Use she/her pronouns.";
          const fullInstructions =
            `${genderInstruction}\n${instructions}`.trim();
          await runRewritePipeline(tailoring.variant_id, fullInstructions, "");
          timer("rewriting", t);

          currentJob.step = "judging";
          t = Date.now();
          const scores = await runReviewPipeline(tailoring.variant_id);
          timer("judging", t);

          currentJob = {
            status: "complete",
            step: null,
            variant_id: tailoring.variant_id,
            scores,
            format: "standard",
            error: null,
          };
        }
        timer("TOTAL pipeline", pipelineStart);
        log(
          "pipeline",
          `Complete. Variant: ${tailoring.variant_id} Format: ${currentJob.format}`,
          null,
          SEVERITY.INFO
        );
      } catch (err) {
        const failedStep = currentJob?.step || "unknown";
        currentJob = {
          status: "error",
          step: null,
          variant_id: null,
          format,
          error: err.message,
        };
        timer("FAILED at " + failedStep, pipelineStart);
        log("pipeline", "Pipeline failed", err);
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
    const variant = getVariant(variantId);
    if (!variant) {
      return res.status(404).json({ ok: false, error: "Variant not found" });
    }

    if (variant.variant_json?.format === "24014") {
      return res.status(400).json({
        ok: false,
        error: "Use POST /api/regenerate/24014 for GovTech 24014 format",
      });
    }

    const t = Date.now();
    const instructions = fs.existsSync(
      path.join(UPLOAD_ROOT, "instructions.txt")
    )
      ? fs.readFileSync(path.join(UPLOAD_ROOT, "instructions.txt"), "utf-8")
      : "";
    const gender = fs.existsSync(path.join(UPLOAD_ROOT, "gender.txt"))
      ? fs.readFileSync(path.join(UPLOAD_ROOT, "gender.txt"), "utf-8").trim()
      : "female";
    const genderInstruction =
      gender === "male"
        ? "The candidate is male. Use he/him pronouns."
        : "The candidate is female. Use she/her pronouns.";
    const minReminder =
      "IMPORTANT: Return exactly 4 project objects. Use NONE for empty slots. Every text field must use 85%+ of its max character budget. Real project descriptions must be at least 200 characters each.";
    const fullInstructions =
      `${genderInstruction}\n${minReminder}\n${instructions}`.trim();
    const fullFeedback = feedback
      ? `${minReminder}\n\nUser feedback: ${feedback}`
      : "";
    const previousCv = variant.variant_json || null;
    const result = await runRewritePipeline(
      variantId,
      fullInstructions,
      fullFeedback,
      previousCv
    );
    log(
      "regenerate",
      `${((Date.now() - t) / 1000).toFixed(1)}s`,
      null,
      SEVERITY.INFO
    );
    res.json({
      ok: true,
      variant_json: result.variant_json,
      variant_id: variantId,
    });
  } catch (err) {
    log("regenerate", "Regenerate failed", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/regenerate/24014", async (req, res) => {
  const feedback = req.body?.feedback || "";
  const variantId = req.body?.variant_id;

  if (!variantId) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }

  try {
    const t = Date.now();
    const result = await run24014FeedbackPipeline(variantId, feedback);
    log(
      "regenerate/24014",
      `${((Date.now() - t) / 1000).toFixed(1)}s`,
      null,
      SEVERITY.INFO
    );
    res.json({
      ok: true,
      variant_json: result.variant_json,
      variant_id: variantId,
    });
  } catch (err) {
    log("regenerate/24014", "Regenerate failed", err);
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
  const files = fs
    .readdirSync(musicDir)
    .filter((f) => f.toLowerCase().endsWith(".mid"));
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
  const vj = { ...variant.variant_json };
  if (vj.projects) {
    vj.projects = vj.projects.filter(
      (p) => p.title !== "NONE" && p.description !== "NONE"
    );
  }
  res.json({ ok: true, variant_id: variant.id, variant_json: vj });
});

app.get("/api/render/24014", (req, res) => {
  const { variant_id } = req.query;
  if (!variant_id) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }
  const variant = getVariant(variant_id);
  if (!variant) {
    return res.status(404).json({ ok: false, error: "Variant not found" });
  }
  const vj = variant.variant_json;
  if (vj?.format !== "24014") {
    return res
      .status(400)
      .json({ ok: false, error: "Variant is not 24014 format" });
  }
  const mp = getMasterProfile(variant.master_profile_id);
  res.json({
    ok: true,
    data: vj,
    slug: mp?.slug || "cv",
  });
});

app.get("/api/render", (req, res) => {
  const { variant_id } = req.query;
  if (!variant_id) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }
  const variant = getVariant(variant_id);
  if (!variant) {
    return res.status(404).json({ ok: false, error: "Variant not found" });
  }
  const mp = getMasterProfile(variant.master_profile_id);
  if (!mp) {
    return res
      .status(404)
      .json({ ok: false, error: "Master profile not found" });
  }

  const portraitRelative = mp.portrait_path
    ? "/" + path.relative(ROOT, mp.portrait_path)
    : "/portraits/default.jpg";

  const profile = {
    name: mp.profile_json.candidate?.full_name || "Unknown",
    department:
      variant.variant_json.department ||
      mp.profile_json.candidate?.primary_title ||
      "Consulting",
    portrait_url: portraitRelative,
  };

  const candidateName = profile.name;
  const trackerCode = generateTracker(variant_id, candidateName);

  const config = {
    // logo_url: "/images/branding/temus_logo_reversed.png",
    // confidential_text: "Confidential — Temus Resource Management Office @ 2026",
    logo_url: "",
    confidential_text: "",
    tracker_code: trackerCode,
  };

  const TAG_CATEGORIES = [
    "design",
    "research",
    "delivery",
    "engineering",
    "tools",
  ];
  const rewrite = { ...variant.variant_json };
  if (rewrite.competencies?.tags) {
    rewrite.competencies.tags = rewrite.competencies.tags.map((t, i) =>
      typeof t === "string"
        ? { label: t, category: TAG_CATEGORIES[i % TAG_CATEGORIES.length] }
        : t
    );
  }
  if (rewrite.projects) {
    rewrite.projects = rewrite.projects.filter(
      (p) => p.title !== "NONE" && p.description !== "NONE"
    );
  }

  res.json({
    ok: true,
    profile,
    rewrite,
    config,
    slug: mp.slug,
  });
});

app.get("/api/export/word", async (req, res) => {
  const { variant_id } = req.query;
  if (!variant_id) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }
  const variant = getVariant(variant_id);
  if (!variant) {
    return res.status(404).json({ ok: false, error: "Variant not found" });
  }
  const mp = getMasterProfile(variant.master_profile_id);
  if (!mp) {
    return res
      .status(404)
      .json({ ok: false, error: "Master profile not found" });
  }

  const profile = {
    name: mp.profile_json.candidate?.full_name || "Unknown",
    department:
      variant.variant_json.department ||
      mp.profile_json.candidate?.primary_title ||
      "Consulting",
  };

  const TAG_CATEGORIES = [
    "design",
    "research",
    "delivery",
    "engineering",
    "tools",
  ];
  const rewrite = { ...variant.variant_json };
  if (rewrite.competencies?.tags) {
    rewrite.competencies.tags = rewrite.competencies.tags.map((t, i) =>
      typeof t === "string"
        ? { label: t, category: TAG_CATEGORIES[i % TAG_CATEGORIES.length] }
        : t
    );
  }

  const config = {
    // confidential_text: "Confidential — Temus Resource Management Office @ 2026",
    confidential_text: "",
  };

  try {
    const buffer = await buildCvDocx({ profile, rewrite, config });
    const filename = `${mp.slug}-cv.docx`;
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    log("export/word", "Word export failed", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/export/word/24014", async (req, res) => {
  const { variant_id } = req.query;
  if (!variant_id) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }
  const variant = getVariant(variant_id);
  if (!variant) {
    return res.status(404).json({ ok: false, error: "Variant not found" });
  }
  const vj = variant.variant_json;
  if (vj?.format !== "24014") {
    return res
      .status(400)
      .json({ ok: false, error: "Variant is not 24014 format" });
  }
  const mp = getMasterProfile(variant.master_profile_id);
  const slug = mp?.slug || "cv";

  try {
    // Temus branding: const logoPath = path.join(ROOT, "images", "branding", "temus_logo_normal.png");
    // const logoPngBuffer = fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : null;
    const logoPngBuffer = null;
    const buffer = await build24014Docx({
      data: vj,
      slug,
      logoPngBuffer,
    });
    const filename = `${slug}-24014.docx`;
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    log("export/word/24014", "Word export failed", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/review", async (req, res) => {
  const { variant_id } = req.query;
  if (!variant_id) {
    return res.status(400).json({ ok: false, error: "variant_id is required" });
  }
  try {
    const scores = await runReviewPipeline(variant_id);
    res.json({ ok: true, scores });
  } catch (err) {
    log("review", "Review failed", err);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.get("/api/tracker", (req, res) => {
  const { code } = req.query;
  if (!code) {
    return res.status(400).json({ ok: false, error: "code is required" });
  }
  const result = lookupTracker(code.toUpperCase());
  if (!result) {
    return res.status(404).json({ ok: false, error: "Tracker code not found" });
  }
  res.json({
    ok: true,
    candidate_name: result.candidate_name,
    generated_at: result.created_at,
    tracker_code: result.tracker_code,
  });
});

// Serve static assets and built frontend in production
app.use("/images", express.static(path.join(ROOT, "images")));
app.use("/portraits", express.static(path.join(ROOT, "portraits")));
app.use("/uploads", express.static(path.join(ROOT, "uploads")));
const distPath = path.join(ROOT, "dist");
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get("*", (req, res, next) => {
    if (!req.path.startsWith("/api")) {
      res.sendFile(path.join(distPath, "index.html"));
    } else next();
  });
}

app.use((err, req, res, _next) => {
  if (
    err instanceof multer.MulterError ||
    err.message?.startsWith("Invalid file type")
  ) {
    return res.status(400).json({ ok: false, error: err.message });
  }
  log("middleware", "Unhandled error", err);
  res.status(500).json({ ok: false, error: "Internal server error" });
});

const PORT = parseInt(process.env.PORT || "5678", 10) + 1;
app.listen(PORT, () => {
  log(
    "server",
    `API listening on http://localhost:${PORT}`,
    null,
    SEVERITY.INFO
  );
});
