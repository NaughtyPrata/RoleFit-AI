/**
 * slug
 * Generates unique URL-safe slugs from candidate names with auto-incrementing suffixes.
 */
"use strict";

import { getDb } from "../db/index.js";

function nameToBase(fullName) {
  return fullName
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function generateSlug(fullName) {
  const base = nameToBase(fullName);
  const db = getDb();

  const rows = db
    .prepare("SELECT slug FROM master_profiles WHERE slug LIKE ? ORDER BY slug")
    .all(`${base}-%`);

  const existing = rows
    .map((r) => {
      const match = r.slug.match(/-(\d+)$/);
      return match ? parseInt(match[1], 10) : 0;
    })
    .filter((n) => !isNaN(n));

  const next = existing.length > 0 ? Math.max(...existing) + 1 : 1;
  return `${base}-${String(next).padStart(2, "0")}`;
}

export { generateSlug };
