# Phase 2: JD Parsing + Fit Planning

Goal: Parse the JD into structured requirements, then create a fit plan mapping candidate profile to JD.

## Agent Registry

- [x] Add `jd_parser` to `agents/registry.yaml` (llama-3.3-70b on Groq)
- [x] Add `fit_planner` to `agents/registry.yaml` (llama-3.3-70b on Groq)

## Prompts

- [x] Create `prompts/jd_parser.md`
- [x] Create `prompts/fit_planner.md`

## Pipeline

- [x] Add `runTailoringPipeline()` to `orchestrator/pipeline.js`
- [x] JD text extraction runs in parallel with CV extraction
- [x] Tailoring runs after extraction completes (needs master_profile_id)

## Database

- [x] Add `insertVariant()` and `getVariant()` to `db/index.js`

## CLI

- [x] Update `scripts/run_extraction.js` to chain extraction + tailoring
- [x] Shows total pipeline time

## Testing

- [ ] **TEST: Run `npm run extract` with both CV and JD in uploads/**
- [ ] Verify: JD parsed into structured JSON
- [ ] Verify: Fit plan maps JD requirements to profile evidence
- [ ] Verify: Variant saved to DB

## Not In Scope

- CV rewriting agent
- Express API / server routes
- Frontend / web components
