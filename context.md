# Project Context: CV Generator (PPTX In, Tailored CV Out)

## Goal
Build a proof of concept CV Generator for consulting bids.

Users upload:
1. Candidate CV in PPTX format (Temus style).
2. Client Job Description (JD) or bid requirements text.

System extracts candidate information, tailors the CV content to match the JD using relevant keywords, emphasizes strengths, downplays weak areas without inventing facts, then renders a final CV in HTML and allows one click PDF download.

PPTX only for v1.

## Core User Flow
1. Upload candidate CV PPTX.
2. System extracts content into a canonical Master Profile and stores it so the user does not need to reupload.
3. Upload or paste JD or bid requirements.
4. System parses JD into:
   Must haves
   Nice to haves
   Keyword and domain taxonomy
5. System generates a Fit Plan:
   What to emphasize
   Which experiences map to must haves
   Target keywords
   Sections to compress or reorder
6. System rewrites the CV into a Tailored Variant using:
   The Fit Plan
   The Master Profile
   Evidence anchors from the original PPTX extraction
7. User reviews in a dashboard before final rendering:
   Diff: original vs rewritten
   Must have checklist coverage
   Keyword coverage
   Evidence clickthrough per bullet
   Inline edits per section
8. User approves the variant.
9. System renders the approved variant into a fixed HTML CV template.
10. User previews the HTML CV.
11. User downloads a PDF using screen to PDF export of the CV container.

## Non Negotiables
No hallucination of facts.
Do not invent:
   Numbers
   Metrics
   Certifications
   Security clearances
   Client names
   Company names
   Awards
   Dates
Do not inflate job titles or seniority.
Reframing is allowed only if it is supported by evidence.

Use an evidence linking mechanism:
Every generated bullet must include source references back to the original PPTX extraction, tied to slide number and shape id.
If confidence is low or evidence is weak, flag it for review.

## Data Model Concept
Two layers:
1. Master Profile (canonical)
   Extracted once per candidate from PPTX.
   Stored for reuse.
2. Variants
   Tailored CV generated per JD or bid requirement.
   Multiple variants per candidate.

Store provenance anchors during extraction:
slide number
shape id or text box index
original text
normalized text
detected section

Each variant bullet should include:
rewritten bullet text
source refs: slide, shape, quote snippet
confidence level: high, med, low

## Review Dashboard Requirements
Pre rendering review is required.
Features:
Section by section review
Diff view for each section
Evidence viewer to jump from rewritten bullet to original source text
Must have checklist with coverage flags
Keyword coverage with missing keyword signals
Inline edit controls
Approve to lock final variant

## Rendering and Export
Rendering:
Use a locked HTML template owned by the codebase.
AI must not generate HTML layout.
AI outputs structured JSON only, matching the template fields.

PDF export:
Use screen to PDF approach on the CV container element only.
Do not export the whole UI.

## Proof of Concept Stack Constraints
Frontend:
Vanilla JS
Vanilla CSS
Vite
Web Components Light DOM

Backend:
Node.js + Express API
PPTX parsing in JS by reading zipped XML
Lightweight local DB on Mac for POC
Recommended: SQLite with JSON blobs for master profile and variant payloads

Storage:
Save PPTX uploads locally.
Store master_profiles and variants in DB.
Store provenance anchors for evidence linking.

## Output Variants
At minimum:
HTML preview
PDF download

Optional later:
Export to PPTX

## Success Criteria for POC
User can upload a PPTX CV and a JD.
System generates a tailored CV variant with:
Visible JD keyword alignment
No invented facts
Evidence links for generated bullets
A usable review dashboard
Stable HTML rendering
Reliable PDF export from HTML
Master profile caching so candidate CV does not need reupload

## Agents:
We will use multi-agent orchestration


## Extraction
We will use 