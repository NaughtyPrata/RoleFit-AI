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
