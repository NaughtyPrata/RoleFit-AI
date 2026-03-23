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
  BorderStyle,
  WidthType,
  ImageRun,
  AlignmentType,
} from "docx";

const PAGE_MARGIN_TWIPS = 1440;
const SPACING_AFTER_SMALL = 60;
const SPACING_AFTER_MEDIUM = 120;
const SPACING_AFTER_LARGE = 200;
const SPACING_SECTION_BEFORE = 240;
const SPACING_FOOTER_BEFORE = 400;

/** 24014: Arial to match web (sans-serif); generous spacing to match preview */
const FONT_24014 = "Arial";
const S_24014 = { after: 120 };
const S_24014_BULLET = { after: 80 };
const S_24014_SECTION = { after: 180 };

function tr24014(text, opts = {}) {
  return new TextRun({ text, font: FONT_24014, ...opts });
}

function p24014(textOrChildren, opts = {}) {
  if (Array.isArray(textOrChildren)) {
    return new Paragraph({ children: textOrChildren, ...opts });
  }
  return new Paragraph({
    children: [tr24014(textOrChildren || "")],
    ...opts,
  });
}

/** 24014 reference: gray header background */
const HEADER_SHADING = { fill: "D9D9D9" };

/** Single black border for cells */
const CELL_BORDER = {
  style: BorderStyle.SINGLE,
  color: "000000",
  size: 1,
  space: 0,
};

/** Table borders */
const TABLE_BORDERS = {
  top: CELL_BORDER,
  bottom: CELL_BORDER,
  left: CELL_BORDER,
  right: CELL_BORDER,
  insideHorizontal: CELL_BORDER,
  insideVertical: CELL_BORDER,
};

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

/** Logo dimensions: scale to ~200px wide (aspect ratio from temus_logo_normal) */
const LOGO_WIDTH = 200;
const LOGO_HEIGHT = Math.round((92.2 / 459.5) * LOGO_WIDTH);

/**
 * Build a Word document from GovTech 24014 format data.
 * Uses table-based layout matching the reference 24014 Word template.
 * @param {object} params
 * @param {object} params.data - variant_json with format "24014"
 * @param {string} params.slug - candidate slug for filename
 * @param {Buffer} params.logoPngBuffer - Temus logo PNG buffer (optional)
 * @returns {Promise<Buffer>}
 */
export async function build24014Docx({ data, slug, logoPngBuffer }) {
  const pp = data.personal_particulars || {};
  const profile = data.profile || {};
  const education = data.education || [];
  const employment = data.employment || [];
  const tech = data.technical_experience || [];
  const ref = data.reference || {};

  const outerRows = [
    ...build24014SectionRow(
      "I. PERSONAL PARTICULARS",
      build24014PersonalParticularsTable(pp)
    ),
    ...build24014SectionRow(
      "II. PROFILE (Brief description of past and present work portfolio)",
      build24014ProfileContent(profile)
    ),
    ...build24014SectionRow(
      "III. EDUCATION / PROFESSIONAL QUALIFICATIONS / CERTIFICATIONS",
      build24014EducationTable(education)
    ),
    ...build24014SectionRow(
      "IV. EMPLOYMENT HISTORY",
      build24014EmploymentTable(employment)
    ),
    ...build24014SectionRow(
      "V. PROFESSIONAL / TECHNICAL EXPERIENCE RELEVANT TO THIS TENDER (e.g. experience on pre-requisite skill sets, length and period of exposure etc.)",
      build24014TechnicalExperienceTable(tech)
    ),
    ...build24014SectionRow(
      "VI. REFERENCE SITES",
      build24014ReferenceContent(ref)
    ),
  ];

  const mainTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    rows: outerRows,
  });

  const docChildren = [];

  if (logoPngBuffer && logoPngBuffer.length > 0) {
    const logoImage = new ImageRun({
      type: "png",
      data: logoPngBuffer,
      transformation: { width: LOGO_WIDTH, height: LOGO_HEIGHT },
    });
    docChildren.push(
      new Paragraph({
        alignment: AlignmentType.LEFT,
        children: [logoImage],
        spacing: { after: SPACING_AFTER_MEDIUM },
      })
    );
  }

  docChildren.push(mainTable);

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
        children: docChildren,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

function cellBorders() {
  return {
    top: CELL_BORDER,
    bottom: CELL_BORDER,
    left: CELL_BORDER,
    right: CELL_BORDER,
  };
}

function sectionHeaderCell(text) {
  return new TableCell({
    children: [
      new Paragraph({
        children: [tr24014(text, { bold: true })],
        spacing: S_24014_SECTION,
      }),
    ],
    shading: HEADER_SHADING,
    borders: cellBorders(),
    margins: CELL_MARGIN,
  });
}

const CELL_MARGIN = { top: 100, bottom: 100, left: 100, right: 100 };

function contentCell(children) {
  return new TableCell({
    children: Array.isArray(children) ? children : [children],
    borders: cellBorders(),
    margins: CELL_MARGIN,
  });
}

function build24014SectionRow(headerText, content) {
  const contentChildren =
    content instanceof Table
      ? [content]
      : Array.isArray(content)
        ? content
        : [new Paragraph({ text: "" })];
  return [
    new TableRow({
      children: [sectionHeaderCell(headerText)],
    }),
    new TableRow({
      children: [
        new TableCell({
          children: contentChildren,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
      ],
    }),
  ];
}

function build24014PersonalParticularsTable(pp) {
  const rows = [
    ["Name of Staff:", pp.name_of_staff || ""],
    ["Role & Level:", pp.designation || ""],
    ["Years of Experience:", pp.years_of_experience || ""],
    ["Citizenship:", pp.citizenship || ""],
    ["Gender:", pp.gender || ""],
    ["Country of Residence:", pp.country_of_residence || ""],
  ];
  const tableRows = rows.map(
    ([label, value]) =>
      new TableRow({
        children: [
          contentCell([p24014(label, { spacing: S_24014 })]),
          contentCell([
            p24014([tr24014(value, { bold: true })], { spacing: S_24014 }),
          ]),
        ],
      })
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    columnWidths: [2500, 6700],
    rows: tableRows,
  });
}

function build24014ProfileContent(profile) {
  const paras = [];
  if (profile.narrative) {
    paras.push(p24014(profile.narrative, { spacing: S_24014 }));
  }
  if (profile.key_achievements?.length) {
    paras.push(
      p24014([tr24014("Key Achievements:", { bold: true })], {
        spacing: S_24014_SECTION,
      })
    );
    for (const a of profile.key_achievements) {
      paras.push(
        new Paragraph({
          children: [tr24014(a)],
          bullet: { level: 0 },
          spacing: S_24014_BULLET,
        })
      );
    }
  }
  if (profile.past_works?.length) {
    const pronoun = profile.past_works_intro || "Their";
    paras.push(
      p24014(`${pronoun} past and present portfolio includes:`, {
        spacing: S_24014,
      })
    );
    paras.push(
      new Paragraph({
        children: [tr24014("Past works:")],
        bullet: { level: 0 },
        spacing: S_24014_BULLET,
      })
    );
    for (const w of profile.past_works) {
      paras.push(
        new Paragraph({
          children: [tr24014(w)],
          bullet: { level: 0 },
          spacing: S_24014_BULLET,
        })
      );
    }
  }
  if (profile.notable_projects?.length) {
    paras.push(
      p24014([tr24014("Other Notable Projects:", { bold: true })], {
        spacing: S_24014_SECTION,
      })
    );
    let letter = 97;
    for (const p of profile.notable_projects) {
      const chr = String.fromCharCode(letter++);
      paras.push(
        p24014(`${chr}. ${p.name || ""} – ${p.description || ""}`, {
          spacing: S_24014,
        })
      );
    }
  }
  if (profile.present_work) {
    paras.push(
      p24014([tr24014("Present Work:", { bold: true })], {
        spacing: S_24014_SECTION,
      })
    );
    paras.push(p24014(profile.present_work, { spacing: S_24014 }));
  }
  return paras.length ? paras : [p24014("")];
}

function build24014EducationTable(education) {
  const headerRow = new TableRow({
    children: [
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("Period", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [
              tr24014(
                "Discipline / University (Name and Country) / Certifications",
                { bold: true }
              ),
            ],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
    ],
  });
  const dataRows = education.map(
    (e) =>
      new TableRow({
        children: [
          contentCell([p24014(e.period || "", { spacing: S_24014 })]),
          contentCell([
            p24014(
              [e.discipline || "", e.institution || ""]
                .filter(Boolean)
                .join(" / "),
              { spacing: S_24014 }
            ),
          ]),
        ],
      })
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    columnWidths: [2200, 7000],
    rows: [headerRow, ...dataRows],
  });
}

function build24014EmploymentTable(employment) {
  const headerRow = new TableRow({
    children: [
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("Period", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("Appointment / Organisations", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("Responsibilities", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
    ],
  });
  const dataRows = employment.map((emp) => {
    const respItems = normalizeResponsibilities(emp.responsibilities);
    const respParas = respItems.map(
      (r) =>
        new Paragraph({
          children: [tr24014(r)],
          bullet: { level: 0 },
          spacing: S_24014_BULLET,
        })
    );
    return new TableRow({
      children: [
        contentCell([p24014(emp.period || "", { spacing: S_24014 })]),
        contentCell([
          p24014(normalizeAppointment(emp.appointment), { spacing: S_24014 }),
        ]),
        contentCell(
          respParas.length ? respParas : [p24014("", { spacing: S_24014 })]
        ),
      ],
    });
  });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    columnWidths: [1400, 2000, 5800],
    rows: [headerRow, ...dataRows],
  });
}

function normalizeResponsibilities(responsibilities) {
  const rawItems = Array.isArray(responsibilities)
    ? responsibilities
    : [responsibilities || ""];
  const out = [];
  for (const item of rawItems) {
    const text = String(item || "");
    const pipeParts = text
      .split("|")
      .map((x) => x.trim())
      .filter(Boolean);
    const parts = [];
    for (const p of pipeParts.length ? pipeParts : [text]) {
      const hyphenParts = p
        .split(/\s-\s/g)
        .map((x) => x.trim())
        .filter(Boolean);
      if (hyphenParts.length) {
        parts.push(...hyphenParts);
      }
    }
    if (parts.length) out.push(...parts);
  }
  return out;
}

function normalizeAppointment(appointment) {
  return String(appointment || "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)
    .flatMap((x) =>
      x
        .split(/\s-\s/g)
        .flatMap((part) => part.split(/\s*\/\s*/g))
        .map((part) => part.trim())
        .filter(Boolean)
    )
    .join(", ");
}

function parseTechnicalBullet(bullet) {
  const match = (bullet || "").match(
    /^(.+?)\s*[–-]\s*(\d+(?:\.\d+)?)\+?\s*years?/i
  );
  if (match) return { area: match[1].trim(), years: match[2] };
  return {
    area: (bullet || "").replace(/\s*[–-]\s*\d+.*$/, "").trim() || bullet,
    years: "",
  };
}

function build24014TechnicalExperienceTable(tech) {
  const flatRows = [];
  let sn = 1;
  for (const cat of tech) {
    for (const b of cat.bullets || []) {
      const { area, years } = parseTechnicalBullet(b);
      if (area) {
        flatRows.push({ sn: sn++, area, years: years || "" });
      }
    }
  }
  const headerRow = new TableRow({
    children: [
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("S/N", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("Areas of experience", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [tr24014("Number of year(s)", { bold: true })],
            spacing: S_24014,
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
        margins: CELL_MARGIN,
      }),
    ],
  });
  const dataRows = flatRows.map(
    (r) =>
      new TableRow({
        children: [
          contentCell([p24014(String(r.sn), { spacing: S_24014 })]),
          contentCell([p24014(r.area, { spacing: S_24014 })]),
          contentCell([p24014(r.years, { spacing: S_24014 })]),
        ],
      })
  );
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: TABLE_BORDERS,
    columnWidths: [1000, 4700, 3500],
    rows: [headerRow, ...dataRows],
  });
}

function build24014ReferenceContent(ref) {
  if (Array.isArray(ref.sites) && ref.sites.length) {
    const headerRow = new TableRow({
      children: [
        new TableCell({
          children: [
            new Paragraph({
              children: [tr24014("S/N", { bold: true })],
              spacing: S_24014,
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                tr24014("Name of Company (i.e. Customer)", { bold: true }),
              ],
              spacing: S_24014,
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                tr24014(
                  "Details of Past / Current Contracts executed by the Supplier",
                  { bold: true }
                ),
              ],
              spacing: S_24014,
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                tr24014("Total Value of Contract", { bold: true }),
              ],
              spacing: S_24014,
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                tr24014("Percentage of Work Completed", { bold: true }),
              ],
              spacing: S_24014,
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [tr24014("Date of Completion", { bold: true })],
              spacing: S_24014,
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
          margins: CELL_MARGIN,
        }),
      ],
    });

    const dataRows = ref.sites.map(
      (s) =>
        new TableRow({
          children: [
            contentCell([p24014(s.sn || "", { spacing: S_24014 })]),
            contentCell([p24014(s.name_of_company || "", { spacing: S_24014 })]),
            contentCell([
              p24014(s.contract_details || "", { spacing: S_24014 }),
            ]),
            contentCell([
              p24014(s.total_value_of_contract || "", { spacing: S_24014 }),
            ]),
            contentCell([
              p24014(s.percentage_of_work_completed || "", {
                spacing: S_24014,
              }),
            ]),
            contentCell([
              p24014(s.date_of_completion || "", { spacing: S_24014 }),
            ]),
          ],
        })
    );

    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: TABLE_BORDERS,
      rows: [headerRow, ...dataRows],
    });
  }

  return [
    p24014(`Email: ${ref.email || ""}`, { spacing: S_24014 }),
    p24014(`Phone: ${ref.phone || ""}`, { spacing: S_24014 }),
  ];
}
