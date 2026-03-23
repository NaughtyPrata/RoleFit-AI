/**
 * generate_demo_24014_docx
 * Creates a demo GovTech 24014 DOCX template for testing the 24014 pipeline.
 * Run: node scripts/generate_demo_24014_docx.js
 */
"use strict";

import { writeFileSync } from "fs";
import { resolve } from "path";
import { build24014Docx } from "../orchestrator/word_export.js";

/** Generic template: all content empty. PPTX + manual input will fill in. */
const sample24014 = {
  format: "24014",
  personal_particulars: {
    name_of_staff: "",
    designation: "",
    years_of_experience: "",
    gender: "",
    citizenship: "",
    country_of_residence: "",
  },
  profile: {
    narrative: "",
    key_achievements: [],
    past_works_intro: "Their",
    past_works: [],
    notable_projects: [],
    present_work: "",
  },
  education: [],
  employment: [],
  technical_experience: [],
  reference: {
    email: "",
    phone: "",
    sites: [],
  },
};

async function main() {
  const buffer = await build24014Docx({
    data: sample24014,
    slug: "demo-24014",
    logoPngBuffer: null,
  });
  const outPath = resolve(process.cwd(), "demo_24014_template.docx");
  writeFileSync(outPath, buffer);
  console.log(`Created: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
