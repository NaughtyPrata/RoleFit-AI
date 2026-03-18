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
      new Paragraph({ children: [new TextRun({ text, bold: true })] }),
    ],
    shading: HEADER_SHADING,
    borders: cellBorders(),
  });
}

function contentCell(children) {
  return new TableCell({
    children: Array.isArray(children) ? children : [children],
    borders: cellBorders(),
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
          contentCell([new Paragraph(label)]),
          contentCell([
            new Paragraph({
              children: [new TextRun({ text: value, bold: true })],
            }),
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
    paras.push(
      new Paragraph({ children: [new TextRun({ text: profile.narrative })] })
    );
  }
  if (profile.key_achievements?.length) {
    paras.push(
      new Paragraph({
        children: [new TextRun({ text: "Key Achievements:", bold: true })],
      })
    );
    for (const a of profile.key_achievements) {
      paras.push(new Paragraph({ text: a, bullet: { level: 0 } }));
    }
  }
  if (profile.past_works?.length) {
    const pronoun = profile.past_works_intro || "Their";
    paras.push(
      new Paragraph({ text: `${pronoun} past and present portfolio includes:` })
    );
    paras.push(new Paragraph({ text: "Past works:", bullet: { level: 0 } }));
    for (const w of profile.past_works) {
      paras.push(new Paragraph({ text: w, bullet: { level: 0 } }));
    }
  }
  if (profile.notable_projects?.length) {
    paras.push(
      new Paragraph({
        children: [
          new TextRun({ text: "Other Notable Projects:", bold: true }),
        ],
      })
    );
    let letter = 97;
    for (const p of profile.notable_projects) {
      const chr = String.fromCharCode(letter++);
      paras.push(
        new Paragraph({
          text: `${chr}. ${p.name || ""} – ${p.description || ""}`,
        })
      );
    }
  }
  if (profile.present_work) {
    paras.push(
      new Paragraph({
        children: [new TextRun({ text: "Present Work:", bold: true })],
      })
    );
    paras.push(new Paragraph({ text: profile.present_work }));
  }
  return paras.length ? paras : [new Paragraph({ text: "" })];
}

function build24014EducationTable(education) {
  const headerRow = new TableRow({
    children: [
      new TableCell({
        children: [
          new Paragraph({
            children: [new TextRun({ text: "Period", bold: true })],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "Discipline / University (Name and Country) / Certifications",
                bold: true,
              }),
            ],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
    ],
  });
  const dataRows = education.map(
    (e) =>
      new TableRow({
        children: [
          contentCell([new Paragraph(e.period || "")]),
          contentCell([
            new Paragraph(
              [e.discipline || "", e.institution || ""]
                .filter(Boolean)
                .join(" / ")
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
            children: [new TextRun({ text: "Period", bold: true })],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: "Appointment / Organisations", bold: true }),
            ],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [new TextRun({ text: "Responsibilities", bold: true })],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
    ],
  });
  const dataRows = employment.map((emp) => {
    const respItems = normalizeResponsibilities(emp.responsibilities);
    const respParas = respItems.map(
      (r) => new Paragraph({ text: r, bullet: { level: 0 } })
    );
    return new TableRow({
      children: [
        contentCell([new Paragraph(emp.period || "")]),
        contentCell([new Paragraph(normalizeAppointment(emp.appointment))]),
        contentCell(respParas.length ? respParas : [new Paragraph("")]),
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
            children: [new TextRun({ text: "S/N", bold: true })],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [
              new TextRun({ text: "Areas of experience", bold: true }),
            ],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
      new TableCell({
        children: [
          new Paragraph({
            children: [new TextRun({ text: "Number of year(s)", bold: true })],
          }),
        ],
        shading: HEADER_SHADING,
        borders: cellBorders(),
      }),
    ],
  });
  const dataRows = flatRows.map(
    (r) =>
      new TableRow({
        children: [
          contentCell([new Paragraph(String(r.sn))]),
          contentCell([new Paragraph(r.area)]),
          contentCell([new Paragraph(r.years)]),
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
              children: [new TextRun({ text: "S/N", bold: true })],
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: "Name of Company (i.e. Customer)",
                  bold: true,
                }),
              ],
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: "Details of Past / Current Contracts executed by the Supplier",
                  bold: true,
                }),
              ],
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: "Total Value of Contract", bold: true }),
              ],
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                new TextRun({
                  text: "Percentage of Work Completed",
                  bold: true,
                }),
              ],
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
        }),
        new TableCell({
          children: [
            new Paragraph({
              children: [
                new TextRun({ text: "Date of Completion", bold: true }),
              ],
            }),
          ],
          shading: HEADER_SHADING,
          borders: cellBorders(),
        }),
      ],
    });

    const dataRows = ref.sites.map(
      (s) =>
        new TableRow({
          children: [
            contentCell([new Paragraph(s.sn || "")]),
            contentCell([new Paragraph(s.name_of_company || "")]),
            contentCell([new Paragraph(s.contract_details || "")]),
            contentCell([new Paragraph(s.total_value_of_contract || "")]),
            contentCell([new Paragraph(s.percentage_of_work_completed || "")]),
            contentCell([new Paragraph(s.date_of_completion || "")]),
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
    new Paragraph({ text: `Email: ${ref.email || ""}` }),
    new Paragraph({ text: `Phone: ${ref.phone || ""}` }),
  ];
}
