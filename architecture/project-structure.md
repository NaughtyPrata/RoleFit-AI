# Project Structure

```
cv-generator/
├── .env                          # Port and API keys (not in git)
├── .gitignore                    # Git ignore rules
├── startup.sh                    # Executable startup script
│
├── context.md                    # Project goal and requirements
├── rules.md                      # Coding rules and conventions
├── extraction-instructions.md    # Schema documentation
├── prompt-instruction.md         # Prompt format guide
│
├── agents/
│   ├── registry.yaml             # Source of truth for all agents
│   └── registry.json             # (optional) generated at runtime
│
├── prompts/                      # All agent prompts (snake_case)
│   ├── slide_transcriber.md
│   ├── profile_builder.md
│   ├── jd_parser.md
│   ├── fit_planner.md
│   └── cv_rewriter.md
│
├── schemas/                      # JSON schemas
│   ├── slide_transcriber_output.schema.json
│   ├── master_profile.schema.json
│   ├── jd_parse.schema.json
│   ├── fit_plan.schema.json
│   └── database.sql
│
├── orchestrator/                 # Multi-agent coordination
│   ├── pipeline.js               # Main pipeline logic
│   ├── agent_executor.js         # Generic agent caller
│   └── registry_loader.js        # Load and validate registry
│
├── architecture/                 # Architecture docs
│   ├── orchestrator.md           # Orchestrator design
│   └── project-structure.md      # This file
│
├── styles/                       # CSS files (atomic structure)
│   ├── reset.css
│   ├── tokens.css
│   ├── atoms/
│   ├── molecules/
│   ├── organisms/
│   └── main.css
│
├── web-components/               # Web Components (Light DOM)
│   └── (component files)
│
├── to-do/                        # Task lists
├── test/                         # Experiments (not in git)
├── readme/                       # Documentation
├── user-share/                   # User drop zone (not in git)
└── images/                       # Image assets
```

## Key Principles

1. **Agent Registry First**: Every agent must be registered before use
2. **Snake Case Naming**: All prompts and agent IDs use snake_case
3. **Schema Validation**: All agent outputs validated against JSON schemas
4. **Evidence Tracking**: Every CV bullet links back to source PPTX
5. **Database + Filesystem**: Structured data in SQLite, files on disk
6. **Orchestrator Coordinates**: Central pipeline manages agent execution
