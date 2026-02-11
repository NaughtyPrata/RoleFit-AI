# PPTX Extraction Pipeline

## Overview

The extraction pipeline converts uploaded PPTX files into structured JSON profiles through multiple stages.

## Pipeline Flow

```
PPTX Upload
  ↓
[Step 1: PPTX → PDF] - LibreOffice headless conversion
  ↓ (saves to temp/pdf/{job_id}.pdf)
[Step 2: PDF → Images] - pdf2image conversion
  ↓ (saves to images/slides/{job_id}/slide_001.jpg, slide_002.jpg, ...)
[Step 3: Image → Transcription] - OpenAI vision API per slide
  ↓ (returns JSON with blocks + bbox per slide)
[Step 4: Transcriptions → Master Profile] - Profile builder agent
  ↓ (combines all slides into one canonical profile)
Master Profile JSON → Database
```

## Stage Details

### Stage 1: PPTX to PDF
- **Tool**: LibreOffice (headless mode)
- **Command**: `soffice --headless --convert-to pdf --outdir {output_dir} {pptx_path}`
- **Output**: Single PDF file
- **Location**: `temp/pdf/{job_id}.pdf`

### Stage 2: PDF to Images
- **Tool**: `pdf2image` Python library (uses poppler-utils)
- **Format**: JPEG (`.jpg`)
- **Resolution**: 150 DPI (optimized for OCR and file size)
- **Quality**: 85 with optimization
- **Naming**: `slide_001.jpg`, `slide_002.jpg`, etc.
- **Location**: `images/slides/{job_id}/slide_NNN.jpg`

### Stage 3: Image Transcription
- **Agent**: `slide_transcriber`
- **Provider**: OpenAI
- **Model**: `gpt-4o-mini`
- **Input**: Single slide image (base64 encoded)
- **Output**: JSON matching `slide_transcriber_output.schema.json`
- **Parallelization**: Process all slides concurrently (Promise.all)

### Stage 4: Profile Building
- **Agent**: `profile_builder`
- **Provider**: OpenRouter
- **Model**: `anthropic/claude-3.5-sonnet`
- **Input**: Array of all slide transcriptions
- **Output**: JSON matching `master_profile.schema.json`
- **Storage**: Database (master_profiles table)

## Dependencies

### System Requirements
```bash
# Install LibreOffice (for PPTX → PDF)
brew install libreoffice

# Install Poppler (for PDF → Images)
brew install poppler
```

### Python Dependencies
```txt
# requirements.txt
pdf2image==1.16.3
Pillow==10.2.0
```

### Node.js Dependencies
```json
{
  "dependencies": {
    "openai": "^4.28.0",
    "axios": "^1.6.7",
    "dotenv": "^16.4.5",
    "better-sqlite3": "^9.4.3"
  }
}
```

## Installation Check

Run this to verify all dependencies:

```bash
# Check LibreOffice
soffice --version

# Check Poppler
pdfinfo -v

# Check Python packages
pip list | grep pdf2image

# Check Node packages
npm list openai
```

## Error Handling

- **PPTX corrupted**: Return error before conversion
- **LibreOffice timeout**: Set 30s timeout, fail gracefully
- **PDF conversion fails**: Log error, return partial results if some slides succeed
- **Image transcription fails**: Mark slide with low confidence, continue with other slides
- **Profile build fails**: Return all transcriptions for manual review
