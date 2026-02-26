/**
 * word_export
 * Module: word_export.js
 * Type: Pure (deterministic, no I/O — produces Buffer from input)
 * Purpose: Generate Word (.docx) documents from CV variant data.
 *
 * Depends on: docx
 * Used by: server/index.js (/api/export/word)
 * Side effects: None
 */
"use strict";

import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
} from "docx";

const PAGE_MARGIN_TWIPS = 1440;
const SPACING_AFTER_SMALL = 60;
const SPACING_AFTER_MEDIUM = 120;
const SPACING_AFTER_LARGE = 200;
const SPACING_SECTION_BEFORE = 240;
const SPACING_FOOTER_BEFORE = 400;

/**
 * Build a Word document from profile, rewrite, and config.
 * @param {object} params
 * @param {object} params.profile - { name, department }
 * @param {object} params.rewrite - variant_json
 * @param {object} params.config - { confidential_text }
 * @returns {Promise<Buffer>}
 */
export async function buildCvDocx({ profile, rewrite, config }) {
  const children = [
    ...buildProfileSection(profile),
    ...buildHeaderSection(rewrite),
    ...buildExperienceSection(rewrite.experience_stats),
    ...buildCompetenciesSection(rewrite.competencies),
    ...buildCertificationsSection(rewrite.certifications),
    ...buildDomainsSection(rewrite.domains),
    ...buildProjectsSection(rewrite.projects),
    ...buildFooterSection(config),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: PAGE_MARGIN_TWIPS,
              right: PAGE_MARGIN_TWIPS,
              bottom: PAGE_MARGIN_TWIPS,
              left: PAGE_MARGIN_TWIPS,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function buildProfileSection(profile) {
  return [
    new Paragraph({
      text: profile.name,
      heading: HeadingLevel.TITLE,
      spacing: { after: SPACING_AFTER_MEDIUM },
    }),
    new Paragraph({
      text: profile.department,
      spacing: { after: SPACING_AFTER_MEDIUM },
    }),
  ];
}

function buildHeaderSection(rewrite) {
  const parts = [];
  if (rewrite.header_title) {
    parts.push(
      new Paragraph({
        text: rewrite.header_title,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: SPACING_AFTER_LARGE, after: SPACING_AFTER_LARGE },
      })
    );
  }
  if (rewrite.description) {
    parts.push(
      new Paragraph({
        children: [new TextRun({ text: rewrite.description, break: 1 })],
        spacing: { after: SPACING_AFTER_LARGE },
      })
    );
  }
  return parts;
}

function buildExperienceSection(experienceStats) {
  if (!experienceStats?.length) return [];
  return [
    new Paragraph({
      text: "Experience",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
    ...experienceStats.map(
      (stat) =>
        new Paragraph({
          text: `${stat.value} ${stat.unit} ${stat.label}`,
          bullet: { level: 0 },
          spacing: { after: SPACING_AFTER_SMALL },
        })
    ),
  ];
}

function buildCompetenciesSection(competencies) {
  if (!competencies) return [];
  const tags = competencies.tags;
  const tagLabels = Array.isArray(tags)
    ? tags.map((t) => (typeof t === "string" ? t : t.label))
    : [];
  const heading = new Paragraph({
    text: "Key Competencies",
    heading: HeadingLevel.HEADING_2,
    spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
  });
  const tagPara = tagLabels.length
    ? [
        new Paragraph({
          text: tagLabels.join(" • "),
          spacing: { after: SPACING_AFTER_MEDIUM },
        }),
      ]
    : [];
  const narrativePara = competencies.narrative
    ? [
        new Paragraph({
          children: [new TextRun({ text: competencies.narrative })],
          spacing: { after: SPACING_AFTER_LARGE },
        }),
      ]
    : [];
  return [heading, ...tagPara, ...narrativePara];
}

function buildCertificationsSection(certifications) {
  if (!certifications?.length) return [];
  return [
    new Paragraph({
      text: "Certifications",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
    ...certifications.map(
      (cert) =>
        new Paragraph({
          text: cert,
          bullet: { level: 0 },
          spacing: { after: SPACING_AFTER_SMALL },
        })
    ),
  ];
}

function buildDomainsSection(domains) {
  if (!domains?.length) return [];
  return [
    new Paragraph({
      text: "Domain Experience",
      heading: HeadingLevel.HEADING_2,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
    new Paragraph({
      text: domains.join(", "),
      spacing: { after: SPACING_AFTER_LARGE },
    }),
  ];
}

function buildProjectsSection(projects) {
  if (!projects?.length) return [];
  const realProjects = projects.filter(
    (p) => p.title !== "NONE" && p.description !== "NONE"
  );
  const heading = new Paragraph({
    text: "Project Highlights",
    heading: HeadingLevel.HEADING_2,
    spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
  });
  const projParas = realProjects.flatMap((proj) => [
    new Paragraph({
      text: proj.title,
      heading: HeadingLevel.HEADING_3,
      spacing: { before: SPACING_AFTER_MEDIUM, after: SPACING_AFTER_SMALL },
    }),
    new Paragraph({
      children: [new TextRun({ text: proj.description })],
      spacing: { after: SPACING_AFTER_MEDIUM },
    }),
  ]);
  return [heading, ...projParas];
}

function buildFooterSection(config) {
  if (!config?.confidential_text) return [];
  return [
    new Paragraph({
      text: config.confidential_text,
      spacing: { before: SPACING_FOOTER_BEFORE },
    }),
  ];
}

/**
 * Build a Word document from GovTech 24014 format data.
 * @param {object} params
 * @param {object} params.data - variant_json with format "24014"
 * @param {string} params.slug - candidate slug for filename
 * @returns {Promise<Buffer>}
 */
export async function build24014Docx({ data, slug }) {
  const pp = data.personal_particulars || {};
  const profile = data.profile || {};
  const education = data.education || [];
  const employment = data.employment || [];
  const tech = data.technical_experience || [];
  const ref = data.reference || {};

  const children = [
    ...build24014PersonalParticulars(pp),
    ...build24014Profile(profile),
    ...build24014Education(education),
    ...build24014Employment(employment),
    ...build24014TechnicalExperience(tech),
    ...build24014Reference(ref),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: PAGE_MARGIN_TWIPS,
              right: PAGE_MARGIN_TWIPS,
              bottom: PAGE_MARGIN_TWIPS,
              left: PAGE_MARGIN_TWIPS,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function build24014PersonalParticulars(pp) {
  return [
    new Paragraph({
      text: "I. PERSONAL PARTICULARS",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
    new Paragraph({
      text: `Name of Staff: ${pp.name_of_staff || ""}`,
      spacing: { after: SPACING_AFTER_SMALL },
    }),
    new Paragraph({
      text: `Designation: ${pp.designation || ""}`,
      spacing: { after: SPACING_AFTER_SMALL },
    }),
    new Paragraph({
      text: `Gender: ${pp.gender || ""}`,
      spacing: { after: SPACING_AFTER_SMALL },
    }),
    new Paragraph({
      text: `Citizenship: ${pp.citizenship || ""}`,
      spacing: { after: SPACING_AFTER_SMALL },
    }),
    new Paragraph({
      text: `Country of Residence: ${pp.country_of_residence || ""}`,
      spacing: { after: SPACING_AFTER_LARGE },
    }),
  ];
}

function build24014Profile(profile) {
  const parts = [
    new Paragraph({
      text: "II. PROFILE (Brief description of past and present work portfolio)",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
  ];
  if (profile.narrative) {
    parts.push(
      new Paragraph({
        children: [new TextRun({ text: profile.narrative })],
        spacing: { after: SPACING_AFTER_MEDIUM },
      })
    );
  }
  if (profile.key_achievements?.length) {
    parts.push(
      new Paragraph({
        text: "Key Achievements:",
        spacing: { before: SPACING_AFTER_MEDIUM, after: SPACING_AFTER_SMALL },
      })
    );
    for (const a of profile.key_achievements) {
      parts.push(
        new Paragraph({
          text: a,
          bullet: { level: 0 },
          spacing: { after: SPACING_AFTER_SMALL },
        })
      );
    }
  }
  if (profile.past_works?.length) {
    const pronoun = profile.past_works_intro || "Their";
    parts.push(
      new Paragraph({
        text: `${pronoun} past and present portfolio includes:`,
        spacing: { before: SPACING_AFTER_MEDIUM, after: SPACING_AFTER_SMALL },
      }),
      new Paragraph({
        text: "Past works:",
        spacing: { after: SPACING_AFTER_SMALL },
      })
    );
    for (const w of profile.past_works) {
      parts.push(
        new Paragraph({
          text: w,
          bullet: { level: 0 },
          spacing: { after: SPACING_AFTER_SMALL },
        })
      );
    }
  }
  if (profile.notable_projects?.length) {
    parts.push(
      new Paragraph({
        text: "Other Notable Projects:",
        spacing: { before: SPACING_AFTER_MEDIUM, after: SPACING_AFTER_SMALL },
      })
    );
    let letter = 97;
    for (const p of profile.notable_projects) {
      const chr = String.fromCharCode(letter++);
      parts.push(
        new Paragraph({
          text: `${chr}. ${p.name || ""} – ${p.description || ""}`,
          spacing: { after: SPACING_AFTER_SMALL },
        })
      );
    }
  }
  if (profile.present_work) {
    parts.push(
      new Paragraph({
        text: "Present Work:",
        spacing: { before: SPACING_AFTER_MEDIUM, after: SPACING_AFTER_SMALL },
      }),
      new Paragraph({
        text: profile.present_work,
        spacing: { after: SPACING_AFTER_LARGE },
      })
    );
  }
  return parts;
}

function build24014Education(education) {
  const parts = [
    new Paragraph({
      text: "III. EDUCATION / PROFESSIONAL QUALIFICATIONS / CERTIFICATIONS",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
  ];
  if (education.length) {
    const rows = [
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph("Period")] }),
          new TableCell({ children: [new Paragraph("Discipline/Certifications")] }),
          new TableCell({ children: [new Paragraph("University/Institute (Name and Country)")] }),
        ],
      }),
      ...education.map(
        (e) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(e.period || "")] }),
              new TableCell({ children: [new Paragraph(e.discipline || "")] }),
              new TableCell({ children: [new Paragraph(e.institution || "")] }),
            ],
          })
      ),
    ];
    parts.push(
      new Table({ rows }),
      new Paragraph({ text: "", spacing: { after: SPACING_AFTER_LARGE } })
    );
  }
  return parts;
}

function build24014Employment(employment) {
  const parts = [
    new Paragraph({
      text: "IV. EMPLOYMENT HISTORY",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
  ];
  if (employment.length) {
    const rows = [
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph("Period")] }),
          new TableCell({ children: [new Paragraph("Appointment / Organisations")] }),
          new TableCell({ children: [new Paragraph("Responsibilities")] }),
        ],
      }),
      ...employment.map(
        (emp) =>
          new TableRow({
            children: [
              new TableCell({ children: [new Paragraph(emp.period || "")] }),
              new TableCell({ children: [new Paragraph(emp.appointment || "")] }),
              new TableCell({ children: [new Paragraph(emp.responsibilities || "")] }),
            ],
          })
      ),
    ];
    parts.push(
      new Table({ rows }),
      new Paragraph({ text: "", spacing: { after: SPACING_AFTER_LARGE } })
    );
  }
  return parts;
}

function build24014TechnicalExperience(tech) {
  const parts = [
    new Paragraph({
      text: "V. PROFESSIONAL / TECHNICAL EXPERIENCE RELEVANT TO THIS TENDER",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
  ];
  for (const cat of tech) {
    if (cat.header) {
      parts.push(
        new Paragraph({
          text: cat.header,
          heading: HeadingLevel.HEADING_2,
          spacing: { before: SPACING_AFTER_MEDIUM, after: SPACING_AFTER_SMALL },
        })
      );
    }
    for (const b of cat.bullets || []) {
      parts.push(
        new Paragraph({
          text: b,
          bullet: { level: 0 },
          spacing: { after: SPACING_AFTER_SMALL },
        })
      );
    }
  }
  return parts;
}

function build24014Reference(ref) {
  return [
    new Paragraph({
      text: "VI. REFERENCE SITES",
      heading: HeadingLevel.HEADING_1,
      spacing: { before: SPACING_SECTION_BEFORE, after: SPACING_AFTER_MEDIUM },
    }),
    new Paragraph({
      text: `Email: ${ref.email || ""}`,
      spacing: { after: SPACING_AFTER_SMALL },
    }),
    new Paragraph({
      text: `Phone: ${ref.phone || ""}`,
      spacing: { after: SPACING_AFTER_LARGE },
    }),
  ];
}
