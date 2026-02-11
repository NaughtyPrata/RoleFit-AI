# JSON Schemas for Multimodal Extraction and Parsing

All schemas are stored as actual JSON files in the `schemas/` directory and referenced by agents in the registry.

## Extraction Pipeline

PPTX files are converted to images before AI processing:

1. **PPTX → PDF** (LibreOffice headless)
2. **PDF → Images** (pdf2image at 150 DPI)
3. **Image → Transcription** (OpenAI vision API)
4. **Transcriptions → Master Profile** (Profile builder agent)

See `architecture/pptx-extraction-pipeline.md` for full details.
Conversion script: `scripts/convert_pptx_to_images.py`

## 1) Slide Transcription Output Schema
Purpose: OpenAI multimodal reads one slide image and returns typed text blocks. No rewriting.

File: `schemas/slide_transcriber_output.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "slide_transcriber_output.schema.json",
  "title": "SlideTranscriberOutput",
  "type": "object",
  "required": ["slide_number", "blocks", "notes"],
  "properties": {
    "slide_number": { "type": "integer", "minimum": 1 },
    "blocks": {
      "type": "array",
      "items": { "$ref": "#/$defs/block" }
    },
    "notes": {
      "type": "array",
      "items": { "$ref": "#/$defs/note" }
    }
  },
  "$defs": {
    "block": {
      "type": "object",
      "required": ["type", "text", "confidence"],
      "properties": {
        "id": { "type": "string", "description": "Unique id within the slide, eg s3_b07" },
        "type": {
          "type": "string",
          "enum": [
            "name",
            "title",
            "heading",
            "summary",
            "role",
            "company",
            "dates",
            "bullet",
            "skills",
            "tools",
            "education",
            "cert",
            "project",
            "other"
          ]
        },
        "text": { "type": "string", "minLength": 1 },
        "confidence": { "type": "string", "enum": ["high", "med", "low"] },
        "bbox": {
          "type": "object",
          "description": "Normalized coords 0.0 to 1.0",
          "required": ["x", "y", "w", "h"],
          "properties": {
            "x": { "type": "number", "minimum": 0, "maximum": 1 },
            "y": { "type": "number", "minimum": 0, "maximum": 1 },
            "w": { "type": "number", "minimum": 0, "maximum": 1 },
            "h": { "type": "number", "minimum": 0, "maximum": 1 }
          },
          "additionalProperties": false
        }
      },
      "additionalProperties": false
    },
    "note": {
      "type": "object",
      "required": ["issue", "detail"],
      "properties": {
        "issue": {
          "type": "string",
          "enum": ["unclear", "cutoff", "tiny_text", "table_layout", "overlap", "image_artifact"]
        },
        "detail": { "type": "string" }
      },
      "additionalProperties": false
    }
  },
  "additionalProperties": false
}
```

## 2) Master Profile Schema

Purpose: Combine all slide blocks into one canonical profile. This is what you store in DB.
This schema is content first, not layout first.

File: `schemas/master_profile.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "master_profile.schema.json",
  "title": "MasterProfile",
  "type": "object",
  "required": ["candidate", "summary", "skills", "experience", "education", "certifications", "projects", "evidence_index"],
  "properties": {
    "candidate": {
      "type": "object",
      "required": ["full_name"],
      "properties": {
        "full_name": { "type": "string" },
        "primary_title": { "type": "string" },
        "email": { "type": "string" },
        "phone": { "type": "string" },
        "location": { "type": "string" },
        "links": { "type": "array", "items": { "type": "string" } }
      },
      "additionalProperties": false
    },
    "summary": {
      "type": "array",
      "description": "Short statements, not paragraphs",
      "items": { "$ref": "#/$defs/lineWithEvidence" }
    },
    "skills": {
      "type": "object",
      "required": ["skill_items"],
      "properties": {
        "skill_items": {
          "type": "array",
          "items": {
            "type": "object",
            "required": ["label"],
            "properties": {
              "label": { "type": "string" },
              "category": { "type": "string", "enum": ["design", "research", "delivery", "engineering", "ai", "tools", "domain", "other"] },
              "evidence": { "type": "array", "items": { "$ref": "#/$defs/evidenceRef" } }
            },
            "additionalProperties": false
          }
        }
      },
      "additionalProperties": false
    },
    "experience": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["role", "organization", "highlights"],
        "properties": {
          "role": { "type": "string" },
          "organization": { "type": "string" },
          "dates": { "type": "string", "description": "Keep as raw string if extraction is inconsistent" },
          "context": { "type": "string", "description": "Optional short role context" },
          "highlights": {
            "type": "array",
            "items": { "$ref": "#/$defs/lineWithEvidence" }
          }
        },
        "additionalProperties": false
      }
    },
    "projects": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["name", "bullets"],
        "properties": {
          "name": { "type": "string" },
          "domain": { "type": "string" },
          "bullets": { "type": "array", "items": { "$ref": "#/$defs/lineWithEvidence" } }
        },
        "additionalProperties": false
      }
    },
    "education": {
      "type": "array",
      "items": { "$ref": "#/$defs/credentialWithEvidence" }
    },
    "certifications": {
      "type": "array",
      "items": { "$ref": "#/$defs/credentialWithEvidence" }
    },
    "evidence_index": {
      "type": "array",
      "description": "Index of all evidence anchors to support clickthrough",
      "items": { "$ref": "#/$defs/evidenceAnchor" }
    }
  },
  "$defs": {
    "lineWithEvidence": {
      "type": "object",
      "required": ["text", "evidence"],
      "properties": {
        "text": { "type": "string" },
        "evidence": { "type": "array", "items": { "$ref": "#/$defs/evidenceRef" } }
      },
      "additionalProperties": false
    },
    "credentialWithEvidence": {
      "type": "object",
      "required": ["label", "evidence"],
      "properties": {
        "label": { "type": "string" },
        "institution": { "type": "string" },
        "year": { "type": "string" },
        "evidence": { "type": "array", "items": { "$ref": "#/$defs/evidenceRef" } }
      },
      "additionalProperties": false
    },
    "evidenceRef": {
      "type": "object",
      "required": ["slide_number"],
      "properties": {
        "slide_number": { "type": "integer", "minimum": 1 },
        "block_id": { "type": "string", "description": "Matches block.id from the slide output" },
        "bbox": { "$ref": "#/$defs/bbox" },
        "quote": { "type": "string", "description": "Short excerpt, do not exceed 200 chars" },
        "confidence": { "type": "string", "enum": ["high", "med", "low"] }
      },
      "additionalProperties": false
    },
    "evidenceAnchor": {
      "type": "object",
      "required": ["slide_number", "block_id", "text"],
      "properties": {
        "slide_number": { "type": "integer", "minimum": 1 },
        "block_id": { "type": "string" },
        "text": { "type": "string" },
        "bbox": { "$ref": "#/$defs/bbox" }
      },
      "additionalProperties": false
    },
    "bbox": {
      "type": "object",
      "required": ["x", "y", "w", "h"],
      "properties": {
        "x": { "type": "number", "minimum": 0, "maximum": 1 },
        "y": { "type": "number", "minimum": 0, "maximum": 1 },
        "w": { "type": "number", "minimum": 0, "maximum": 1 },
        "h": { "type": "number", "minimum": 0, "maximum": 1 }
      },
      "additionalProperties": false
    }
  },
  "additionalProperties": false
}
```

## 3) JD Parse Schema

Purpose: Turn the JD into structured requirements the scoring and rewrite steps can use.
This maps directly to your client JD sections.

File: `schemas/jd_parse.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "jd_parse.schema.json",
  "title": "JDParse",
  "type": "object",
  "required": ["role_title", "responsibilities", "required", "good_to_have", "signals", "keywords"],
  "properties": {
    "role_title": { "type": "string" },
    "responsibilities": { "type": "array", "items": { "type": "string" } },
    "required": { "type": "array", "items": { "type": "string" } },
    "good_to_have": { "type": "array", "items": { "type": "string" } },
    "signals": {
      "type": "object",
      "required": ["seniority", "delivery_mode", "domain"],
      "properties": {
        "seniority": { "type": "string", "enum": ["junior", "mid", "senior", "lead", "unknown"] },
        "delivery_mode": { "type": "array", "items": { "type": "string", "enum": ["agile", "waterfall", "unknown"] } },
        "domain": { "type": "array", "items": { "type": "string" } }
      },
      "additionalProperties": false
    },
    "keywords": {
      "type": "object",
      "required": ["tools", "methods", "concepts", "documentation", "accessibility"],
      "properties": {
        "tools": { "type": "array", "items": { "type": "string" } },
        "methods": { "type": "array", "items": { "type": "string" } },
        "concepts": { "type": "array", "items": { "type": "string" } },
        "documentation": { "type": "array", "items": { "type": "string" } },
        "accessibility": { "type": "array", "items": { "type": "string" } }
      },
      "additionalProperties": false
    }
  },
  "additionalProperties": false
}
```


## 4) Fit Plan Schema

Purpose: Decide what to emphasize and what evidence to use for the rewrite, before any rewriting happens.

File: `schemas/fit_plan.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "fit_plan.schema.json",
  "title": "FitPlan",
  "type": "object",
  "required": ["target_keywords", "mapping", "deemphasis", "risks"],
  "properties": {
    "target_keywords": { "type": "array", "items": { "type": "string" } },
    "mapping": {
      "type": "array",
      "items": {
        "type": "object",
        "required": ["jd_item", "evidence"],
        "properties": {
          "jd_item": { "type": "string" },
          "evidence": { "type": "array", "items": { "$ref": "master_profile.schema.json#/$defs/evidenceRef" } }
        },
        "additionalProperties": false
      }
    },
    "deemphasis": {
      "type": "array",
      "description": "Things to compress or move lower, never delete facts",
      "items": { "type": "string" }
    },
    "risks": {
      "type": "array",
      "description": "Gaps or weak evidence that must be reviewed",
      "items": { "type": "string" }
    }
  },
  "additionalProperties": false
}
```

