/**
 * effect.cv_dummy_data
 * Loads CV render data from API or falls back to dummy data for cv-output page.
 */
"use strict";

import { log } from "./effect.error.js";
import { API_BASE } from "./config.js";
import "../web-components/cv-topbar.js";
import "../web-components/cv-portrait.js";
import "../web-components/cv-stats.js";
import "../web-components/cv-certs.js";
import "../web-components/cv-domains.js";
import "../web-components/cv-description.js";
import "../web-components/cv-competencies.js";
import "../web-components/cv-projects.js";
import "../web-components/cv-footer.js";
import "../web-components/cv-canvas.js";

const dummyProfile = {
  name: "Samuel Tan",
  department: "Consulting and Design",
  portrait_url: "/portraits/samuel-tan-01.jpg",
};

const dummyRewrite = {
  header_title:
    "Dedicated Service Designer for Healthcare Digital Transformation Projects",
  description:
    "Samuel is a T-shaped service designer with 6 years of experience across public and private sectors. He brings deep expertise in user research, interaction design, and design systems — with a strong ability to translate complex requirements into intuitive digital experiences for government and enterprise clients across Southeast Asia and beyond, delivering measurable business outcomes.",
  competencies: {
    tags: [
      { label: "Service Design", category: "design" },
      { label: "UX Design", category: "design" },
      { label: "User Research", category: "research" },
      { label: "Design Systems", category: "design" },
      { label: "Figma", category: "tools" },
      { label: "Agile", category: "delivery" },
      { label: "HTML/CSS", category: "engineering" },
      { label: "JavaScript", category: "engineering" },
      { label: "Miro", category: "tools" },
      { label: "Stakeholder Management", category: "delivery" },
    ],
    narrative:
      "Samuel's core strengths align closely with the requirements of this engagement — combining hands-on design system expertise in Figma with strong documentation practices and user research capabilities. His experience bridging design and development teams ensures feasible, well-documented handoffs that maintain consistency across multiple product streams and vendor teams working in parallel on complex engagements.",
  },
  projects: [
    {
      title: "National Healthcare Portal Redesign",
      description:
        "Led the end-to-end service design for a national healthcare digital platform serving 2M+ citizens. Conducted over 200 user interviews and co-design workshops with clinicians and patients to map service journeys, identify pain points, and redesign appointment booking, referral tracking, and patient communication flows.",
    },
    {
      title: "Enterprise Design System",
      description:
        "Designed and implemented a unified component design system adopted across 5 product teams. Established design tokens, interaction patterns, and accessibility guidelines that reduced design-to-dev handoff time by 40% and ensured visual consistency across all citizen-facing government applications.",
    },
    {
      title: "Digital Banking Mobile App",
      description:
        "Redesigned the end-to-end mobile banking experience for a regional bank with 500K+ active users. Conducted usability testing across 3 rounds to validate new navigation patterns, resulting in a 28% improvement in task completion rates and a 15-point increase in customer satisfaction scores.",
    },
    {
      title: "Smart Nation Citizen Services Portal",
      description:
        "Led service blueprinting and UX design for a multi-agency citizen services portal integrating 12 government services into a single platform. Created comprehensive journey maps, wireframes, and design documentation that enabled parallel development across 4 vendor teams.",
    },
  ],
  experience_stats: [
    { value: 4, unit: "Years", label: "Service Design" },
    { value: 2, unit: "Years", label: "UX Design" },
  ],
  certifications: [
    "Google UX Design Certificate",
    "AWS Cloud Practitioner",
    "Certified Scrum Master (CSM)",
  ],
  domains: ["Healthcare", "Government", "Financial Services"],
};

const dummyConfig = {
  // logo_url: "/images/branding/temus_logo_reversed.png",
  // confidential_text: "Confidential — Temus Resource Management Office @ 2026",
  logo_url: "",
  confidential_text: "",
};

async function loadRenderData(variantId) {
  try {
    const res = await fetch(`${API_BASE}/render?variant_id=${variantId}`);
    const data = await res.json();
    if (data.ok) return data;
  } catch (err) {
    log("effect.cv_dummy_data", "Failed to load render data", err);
  }
  return null;
}

document.addEventListener("DOMContentLoaded", async () => {
  const canvas = document.getElementById("cv-canvas");
  const variantId = new URLSearchParams(window.location.search).get(
    "variant_id"
  );

  if (variantId) {
    const renderData = await loadRenderData(variantId);
    if (renderData) {
      canvas.setData({
        profile: renderData.profile,
        rewrite: renderData.rewrite,
        config: renderData.config,
      });
      window.__cvSlug = renderData.slug;
      return;
    }
  }

  canvas.setData({
    profile: dummyProfile,
    rewrite: dummyRewrite,
    config: dummyConfig,
  });
});
