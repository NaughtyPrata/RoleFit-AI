-- CV Generator Database Schema
-- SQLite database for storing master profiles, variants, and evidence

CREATE TABLE IF NOT EXISTS master_profiles (
  id TEXT PRIMARY KEY,
  candidate_name TEXT NOT NULL,
  slug TEXT NOT NULL,
  pptx_file_path TEXT NOT NULL,
  portrait_path TEXT,
  profile_json TEXT NOT NULL, -- JSON blob matching master_profile.schema.json
  evidence_index_json TEXT NOT NULL, -- JSON array of evidence anchors
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS variants (
  id TEXT PRIMARY KEY,
  master_profile_id TEXT NOT NULL,
  jd_text TEXT NOT NULL,
  jd_parse_json TEXT NOT NULL, -- JSON blob matching jd_parse.schema.json
  fit_plan_json TEXT NOT NULL, -- JSON blob matching fit_plan.schema.json
  variant_json TEXT NOT NULL, -- Rewritten CV content as JSON
  tracker_code TEXT,
  approved BOOLEAN DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(master_profile_id) REFERENCES master_profiles(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS slide_extractions (
  id TEXT PRIMARY KEY,
  master_profile_id TEXT NOT NULL,
  slide_number INTEGER NOT NULL,
  slide_image_path TEXT NOT NULL,
  transcription_json TEXT NOT NULL, -- JSON blob matching slide_transcriber_output.schema.json
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(master_profile_id) REFERENCES master_profiles(id) ON DELETE CASCADE
);

-- Index for faster lookups
CREATE INDEX IF NOT EXISTS idx_variants_profile ON variants(master_profile_id);
CREATE INDEX IF NOT EXISTS idx_slides_profile ON slide_extractions(master_profile_id);
CREATE INDEX IF NOT EXISTS idx_variants_approved ON variants(approved);
CREATE UNIQUE INDEX IF NOT EXISTS idx_variants_tracker ON variants(tracker_code);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_slug ON master_profiles(slug);
