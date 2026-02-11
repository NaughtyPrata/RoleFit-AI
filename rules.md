# Project Rules 
## System
You are working on a Mac.  
Homebrew is installed. If you need a brew install, tell me the exact command and I will run it.

## Core Stack Required
Use Vanilla JavaScript only.  
Use Vanilla CSS only.  
Use Vite.  
Use Web Components with Light DOM.  
Use CDN for Tailwind, fonts, and a free icon set.  
Prefer external JS and external CSS. Use internal only if absolutely necessary.

## Banned
No React or other heavy frameworks.  
No inline CSS.  
No internal CSS inside HTML.  
No CSS inside any JS file.  
No prompts inside any JS file.  
No `!important`.  
No hard coded API keys. If detected, remove immediately, move to `.env`, and warn the user.

## HTML Rules
Every HTML file must include a top comment stating:  
No inline or internal CSS styles are allowed.

## CSS Rules and Structure
All CSS files go into `styles/`.  
Must include `styles/reset.css`.  
Use design tokens in `styles/tokens.css`.  
Use atomic structure:
- Atoms: primitive styles like colors, spacing, typography, borders
- Molecules: small UI patterns like button, input, form row
- Organisms: full Web Components

Use `styles/main.css` as the entry point and import files in the correct hierarchy.

## Web Components Rules
Store all Web Components in `web-components/`.  
Use Light DOM only.  
Each component should have clear JSDoc style comments explaining usage and dependencies.

## JavaScript Rules
Use ECMAScript modules.  
Use `"use strict"`.  
Code in strict functional programming style:
- No shared mutable state
- No in place mutation of objects or arrays
- Prefer pure functions
- Side effects only in clearly named edge modules, for example `apiClient.js`, `domEvents.js`

Comment complex functions clearly with dependencies and usage.

## Node and Startup
Create and maintain `startup.sh` in the project root.  
`startup.sh` must be executable.  
`startup.sh` must aggressively free the port before starting the server.  
`startup.sh` should print clear status messages with icons showing what is running.

## Environment Variables
Use `.env` for port and any API keys.  
If `PORT` is not present, add it using an uncommon port number to avoid conflicts on Mac.  
Add `.env` to `.gitignore` immediately once created.

## Prompts and AI Usage
All prompts must live in `prompts/`.  
Any AI related function must have a prompt file in snake_case matching the function name.
Example: if function is `transcribeSlide()`, prompt file is `prompts/transcribe_slide.md`

Every AI call must include a code comment noting:
- which agent is used
- which model is used
- where the agent is called from

## Agents
Multi agent calls use OpenRouter for most use cases.  
OpenAI is used for multimodal slide image text extraction.
ALL agents MUST have prompts and follow the prompts rules, see prompt-instruction.md

### Agent Registry (Required)
An agent registry must exist to keep track of all agents.

Location:
- `agents/registry.yaml` is the source of truth.
- Optional: generate `agents/registry.json` at runtime for strict parsing.

Rules:
- Every agent must be registered before it can be used in code.
- Any AI related function must reference an agent by `agent_id` from the registry.
- Registry entries must point to a prompt file in `prompts/` using snake_case naming.
- Registry entries must specify the model provider (openrouter or openai).
- Registry entries should reference output schema files in `schemas/` directory.

Minimum fields per agent:
- `id` (snake_case)
- `name`
- `version`
- `enabled`
- `provider` (openrouter or openai)
- `model`
- `description`
- `tags`
- `prompt_file` (path to snake_case prompt file in prompts/)
- `input_schema` (optional, path to schema file in schemas/)
- `output_schema` (required, path to schema file in schemas/)
- `params` (temperature, max_tokens)
- `guardrails`

Example `agents/registry.yaml` format:
```yaml
version: 1
agents:
  - id: slide_transcriber
    name: Slide Transcriber
    version: 0.1.0
    enabled: true
    provider: openai
    model: gpt-4o-mini
    description: Transcribe slide images into structured JSON blocks.
    tags: [extraction, vision]
    prompt_file: prompts/slide_transcriber.md
    output_schema: schemas/slide_transcriber_output.schema.json
    params:
      temperature: 0
      max_tokens: 4000
    guardrails:
      - transcribe_only
      - no_invented_facts
      - mark_low_confidence_when_unsure

  - id: jd_parser
    name: JD Parser
    version: 0.1.0
    enabled: true
    provider: openrouter
    model: anthropic/claude-3.5-sonnet
    description: Convert JD text into must haves, nice to haves, and keyword taxonomy.
    tags: [jd, parsing]
    prompt_file: prompts/jd_parser.md
    output_schema: schemas/jd_parse.schema.json
    params:
      temperature: 0.2
      max_tokens: 4000
    guardrails:
      - output_json_only
```

## Git Rules

- Local git only, no pushing required.
- Commit message prefixes required: `FEAT:`, `FIX:`, `REVERT:`, `CHORE:`, `DOCS:`.
- Keep `.gitignore` updated whenever new generated folders appear.
- Before committing, verify `.gitignore` is up to date.

## Project Directories

### to-do/

Store all task lists here as markdown.
Use checkboxes.
For long work, create a task list and tick items as they are completed.
After any coding session, update the task list and recommend the next best task.

### test/

Put any throwaway scripts or experiments here.
Name files: `test_[purpose]_[reusable-or-not].[ext]`
Add test/ to .gitignore.

### architecture/

Store architecture plans and diagrams here in markdown.
Use Mermaid diagrams inside these files when needed.

### readme/

Store README files here.
Only write or update documentation when I ask.

### user-share/

Only check this when I tell you I placed something there.
Add user-share/ to .gitignore.

### images/
Store all images here.


### agents/

Store agent registry files here:

- agents/registry.yaml (source of truth)
- optional: agents/registry.json (generated at runtime)

### schemas/

Store all JSON schemas here:

- schemas/*.schema.json (output schemas for agents)
- schemas/database.sql (SQLite database schema)

### prompts/

Store all agent prompts here using snake_case naming.
Every agent in the registry must have a corresponding prompt file.

### orchestrator/

Store orchestration logic:

- orchestrator/pipeline.js (main pipeline coordination)
- orchestrator/agent_executor.js (generic agent caller)
- orchestrator/registry_loader.js (load and validate registry)