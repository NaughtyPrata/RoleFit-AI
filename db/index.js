"use strict";

import Database from "better-sqlite3";
import { readFileSync } from "fs";
import { resolve } from "path";
import { randomUUID } from "crypto";

const DB_PATH = resolve("cv_generator.db");
const SCHEMA_PATH = resolve("schemas/database.sql");

let db = null;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");

    const schema = readFileSync(SCHEMA_PATH, "utf-8");
    db.exec(schema);
  }
  return db;
}

function insertMasterProfile(candidateName, pptxFilePath, profileJson, evidenceIndexJson) {
  const id = randomUUID();
  const stmt = getDb().prepare(`
    INSERT INTO master_profiles (id, candidate_name, pptx_file_path, profile_json, evidence_index_json)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(id, candidateName, pptxFilePath, JSON.stringify(profileJson), JSON.stringify(evidenceIndexJson));
  return id;
}

function insertSlideExtraction(masterProfileId, slideNumber, slideImagePath, transcriptionJson) {
  const id = randomUUID();
  const stmt = getDb().prepare(`
    INSERT INTO slide_extractions (id, master_profile_id, slide_number, slide_image_path, transcription_json)
    VALUES (?, ?, ?, ?, ?)
  `);
  stmt.run(id, masterProfileId, slideNumber, slideImagePath, JSON.stringify(transcriptionJson));
  return id;
}

function getMasterProfile(id) {
  const row = getDb().prepare("SELECT * FROM master_profiles WHERE id = ?").get(id);
  if (!row) return null;
  return {
    ...row,
    profile_json: JSON.parse(row.profile_json),
    evidence_index_json: JSON.parse(row.evidence_index_json),
  };
}

function getSlideExtractions(masterProfileId) {
  const rows = getDb()
    .prepare("SELECT * FROM slide_extractions WHERE master_profile_id = ? ORDER BY slide_number")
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
  stmt.run(id, masterProfileId, jdText, JSON.stringify(jdParseJson), JSON.stringify(fitPlanJson));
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

function closeDb() {
  if (db) {
    db.close();
    db = null;
  }
}

export {
  getDb,
  insertMasterProfile,
  insertSlideExtraction,
  getMasterProfile,
  getSlideExtractions,
  insertVariant,
  getVariant,
  closeDb,
};
