/**
 * db/index
 * SQLite database layer for master profiles, slide extractions, and variants.
 */
"use strict";

import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { resolve } from "path";
import { randomUUID, createHmac } from "crypto";

const DB_PATH = resolve("cv_generator.db");
const SCHEMA_PATH = resolve("schemas/database.sql");

let db = null;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");

    const tableExists = db
      .prepare(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='variants'"
      )
      .get();
    if (tableExists) {
      const cols = db.prepare("PRAGMA table_info(variants)").all();
      if (!cols.some((c) => c.name === "tracker_code")) {
        db.exec("ALTER TABLE variants ADD COLUMN tracker_code TEXT");
      }
    }

    const schema = readFileSync(SCHEMA_PATH, "utf-8");
    db.exec(schema);
  }
  return db;
}

function insertMasterProfile(
  candidateName,
  slug,
  pptxFilePath,
  profileJson,
  evidenceIndexJson
) {
  const id = randomUUID();
  const stmt = getDb().prepare(`
    INSERT INTO master_profiles (id, candidate_name, slug, pptx_file_path, profile_json, evidence_index_json)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    candidateName,
    slug,
    pptxFilePath,
    JSON.stringify(profileJson),
    JSON.stringify(evidenceIndexJson)
  );
  return id;
}

function updateMasterProfilePaths(id, slug, portraitPath, slideImageDir) {
  const stmt = getDb().prepare(`
    UPDATE master_profiles SET portrait_path = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `);
  stmt.run(portraitPath, id);

  if (slideImageDir) {
    getDb().prepare(`
      UPDATE slide_extractions SET slide_image_path = REPLACE(slide_image_path, slide_image_path, ?) WHERE master_profile_id = ?
    `);
  }
}

function insertSlideExtraction(
  masterProfileId,
  slideNumber,
  slideImagePath,
  transcriptionJson
) {
  const id = randomUUID();
  const stmt = getDb().prepare(`
    INSERT INTO slide_extractions (id, master_profile_id, slide_number, slide_image_path, transcription_json)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(
    id,
    masterProfileId,
    slideNumber,
    slideImagePath,
    JSON.stringify(transcriptionJson)
  );
  return id;
}

function getMasterProfile(id) {
  const row = getDb()
    .prepare("SELECT * FROM master_profiles WHERE id = ?")
    .get(id);
  if (!row) return null;
  return {
    ...row,
    profile_json: JSON.parse(row.profile_json),
    evidence_index_json: JSON.parse(row.evidence_index_json),
  };
}

function getSlideExtractions(masterProfileId) {
  const rows = getDb()
    .prepare(
      "SELECT * FROM slide_extractions WHERE master_profile_id = ? ORDER BY slide_number"
    )
    .all(masterProfileId);
  return rows.map((row) => ({
    ...row,
    transcription_json: JSON.parse(row.transcription_json),
  }));
}

function insertVariant(masterProfileId, jdText, jdParseJson, fitPlanJson) {
  const id = randomUUID();
  const stmt = getDb().prepare(`
    INSERT INTO variants (id, master_profile_id, jd_text, jd_parse_json, fit_plan_json, variant_json)
    VALUES (?, ?, ?, ?, ?, '{}')
  `);
  stmt.run(
    id,
    masterProfileId,
    jdText,
    JSON.stringify(jdParseJson),
    JSON.stringify(fitPlanJson)
  );
  return id;
}

function getVariant(id) {
  const row = getDb().prepare("SELECT * FROM variants WHERE id = ?").get(id);
  if (!row) return null;
  return {
    ...row,
    jd_parse_json: JSON.parse(row.jd_parse_json),
    fit_plan_json: JSON.parse(row.fit_plan_json),
    variant_json: JSON.parse(row.variant_json),
  };
}

function updateVariantJson(variantId, variantJson) {
  getDb()
    .prepare(
      "UPDATE variants SET variant_json = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    )
    .run(JSON.stringify(variantJson), variantId);
}

function getLatestVariant(masterProfileId) {
  const row = getDb()
    .prepare(
      "SELECT * FROM variants WHERE master_profile_id = ? ORDER BY created_at DESC LIMIT 1"
    )
    .get(masterProfileId);
  if (!row) return null;
  return {
    ...row,
    jd_parse_json: JSON.parse(row.jd_parse_json),
    fit_plan_json: JSON.parse(row.fit_plan_json),
    variant_json: JSON.parse(row.variant_json),
  };
}

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

function updateSlideImagePaths(masterProfileId, oldDir, newDir) {
  const rows = getDb()
    .prepare(
      "SELECT id, slide_image_path FROM slide_extractions WHERE master_profile_id = ?"
    )
    .all(masterProfileId);

  const stmt = getDb().prepare(
    "UPDATE slide_extractions SET slide_image_path = ? WHERE id = ?"
  );
  for (const row of rows) {
    const updated = row.slide_image_path.replace(oldDir, newDir);
    stmt.run(updated, row.id);
  }
}

function generateTracker(variantId, candidateName) {
  const secret = process.env.HMAC_SECRET;
  if (!secret) return null;
  const timestamp = new Date().toISOString();
  const payload = `${timestamp}|${candidateName}|${variantId}`;
  const hash = createHmac("sha256", secret)
    .update(payload)
    .digest("hex")
    .slice(0, 12);
  const code =
    `${hash.slice(0, 4)}-${hash.slice(4, 8)}-${hash.slice(8, 12)}`.toUpperCase();
  getDb()
    .prepare(
      "UPDATE variants SET tracker_code = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    )
    .run(code, variantId);
  return code;
}

function lookupTracker(trackerCode) {
  const row = getDb()
    .prepare(
      `SELECT v.id, v.tracker_code, v.created_at, mp.candidate_name
     FROM variants v
     JOIN master_profiles mp ON mp.id = v.master_profile_id
     WHERE v.tracker_code = ?`
    )
    .get(trackerCode);
  return row || null;
}

export {
  getDb,
  insertMasterProfile,
  insertSlideExtraction,
  getMasterProfile,
  getSlideExtractions,
  insertVariant,
  getVariant,
  updateVariantJson,
  getLatestVariant,
  updateMasterProfilePaths,
  updateSlideImagePaths,
  generateTracker,
  lookupTracker,
  closeDb,
};
