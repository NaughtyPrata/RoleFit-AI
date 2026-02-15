/**
 * pure.dummy_review_data
 * Static dummy data for CV review page development and fallback.
 */
"use strict";

export const dummyScores = [
  {
    score: 82,
    label: "Relevance",
    model: "GPT-4o",
    focus: "JD keyword alignment, skills match, domain fit",
  },
  {
    score: 76,
    label: "Narrative",
    model: "Claude Opus",
    focus: "Coherence, tone, clarity, persuasiveness",
  },
  {
    score: 91,
    label: "Accuracy",
    model: "Gemini 2.5",
    focus: "Factual consistency, no hallucination, evidence grounding",
  },
];

export const dummyRewrite = {
  header_title:
    "Dedicated Service Designer for Healthcare Digital Transformation Projects",
  description:
    "Samuel is a T-shaped service designer with 6 years of experience across public and private sectors. He brings deep expertise in user research, interaction design, and design systems \u2014 with a strong ability to translate complex requirements into intuitive digital experiences for government and enterprise clients across Southeast Asia and beyond, delivering measurable business outcomes.",
  competencies: {
    tags: [
      "Service Design",
      "UX Design",
      "User Research",
      "Design Systems",
      "Figma",
      "Agile",
      "HTML/CSS",
      "JavaScript",
      "Miro",
      "Stakeholder Management",
    ],
    narrative:
      "Samuel\u2019s core strengths align closely with the requirements of this engagement \u2014 combining hands-on design system expertise in Figma with strong documentation practices and user research capabilities. His experience bridging design and development teams ensures feasible, well-documented handoffs that maintain consistency across multiple product streams and vendor teams working in parallel on complex engagements.",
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
