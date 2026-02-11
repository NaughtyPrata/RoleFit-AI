# Phase 1: PPTX Extraction Pipeline

Goal: Drop a PPTX into `uploads/cv/`, run a command, get structured slide transcription JSON stored in SQLite.

## Already Done

- [x] `scripts/convert_pptx_to_images.py` — PPTX to PDF to JPEGs
- [x] `schemas/slide_transcriber_output.schema.json`
- [x] `schemas/master_profile.schema.json`
- [x] `schemas/database.sql`
- [x] Architecture docs (pipeline, orchestrator, project structure)
- [x] `uploads/cv/` and `uploads/jd/` directories created

## 1. Environment and Setup

- [x] Verify system deps: `pdfinfo -v` OK. **LibreOffice needed: `brew install libreoffice`**
- [x] Create Python venv, install `requirements.txt` (bumped Pillow to >=10.4.0 for Python 3.14)
- [x] Run `npm install`
- [x] Create `.env` with `PORT`, `OPENAI_API_KEY`, `OPENROUTER_API_KEY`
- [x] Add `venv/`, `temp/`, `images/slides/` to `.gitignore`
- [x] Create `startup.sh` (executable, frees port, checks deps)

## 2. Agent Registry — slide_transcriber

- [x] Create `agents/registry.yaml` with `slide_transcriber` entry
- [x] Create `prompts/slide_transcriber.md` following prompt-instruction format

## 3. Agent Registry — profile_builder

- [x] Add `profile_builder` entry to `agents/registry.yaml`
- [x] Create `prompts/profile_builder.md` following prompt-instruction format

## 4. Orchestrator Core

- [x] Create `orchestrator/registry_loader.js` — load and validate YAML registry
- [x] Create `orchestrator/agent_executor.js` — generic agent caller (read registry, load prompt, call LLM, validate output against schema)
- [x] Create `orchestrator/pptx_converter.js` — Node-to-Python bridge via `child_process`

## 5. Extraction Pipeline

- [x] Create `orchestrator/pipeline.js` — `runExtractionPipeline(pptxPath)`
  - Step A: Call Python script (PPTX to images)
  - Step B: For each slide image, call `slide_transcriber` agent (parallel)
  - Step C: Call `profile_builder` agent with all transcriptions
  - Step D: Store master profile and slide extractions in SQLite

## 6. Database Layer

- [x] Create `db/index.js` — initialize SQLite, run `database.sql`, expose CRUD helpers

## 7. CLI Test Runner

- [x] Create `scripts/run_extraction.js` + `npm run extract` command
- [ ] **TEST: Drop a PPTX into `uploads/cv/` and run `npm run extract`**

## 8. Validation and Error Handling

- [x] Validate agent outputs against JSON schemas before DB insert
- [x] Handle partial failures (logged per agent)
- [x] Log agent execution details (agent id, model, duration)

## Blocker

- [ ] **Install LibreOffice**: `brew install libreoffice`

## Not In Scope

- Express API / server routes
- Frontend / web components
- JD parsing, fit planning, CV rewriting
