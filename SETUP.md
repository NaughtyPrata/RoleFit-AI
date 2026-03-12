# Setup Guide

## Prerequisites

### 1. System Dependencies (Mac)

```bash
# Install LibreOffice (for PPTX → PDF conversion)
brew install libreoffice

# Install Poppler (for PDF → Image conversion)
brew install poppler

# Verify installations
soffice --version
pdfinfo -v
```

### 2. Python Setup (Extraction Service)

```bash
cd extraction-service
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Verify
pip list | grep fastapi
```

### 3. Node.js Setup

```bash
# Install Node dependencies
npm install

# Verify
npm list
```

### 4. Environment Variables

Create a `.env` file in the project root:

```bash
# Port
PORT=5678

# Extraction microservice (optional; defaults to http://localhost:9000)
# EXTRACTION_SERVICE_URL=http://localhost:9000

# OpenAI API Key (for slide transcription)
OPENAI_API_KEY=your_openai_key_here

# OpenRouter API Key (for other agents)
OPENROUTER_API_KEY=your_openrouter_key_here
```

## Architecture: Extraction Microservice

The Python extraction logic (JD PDF, PPTX text, portrait) runs in a separate **extraction microservice** for scalability. When you run `./startup.sh`, it starts:

1. **Extraction service** (port 9000) – FastAPI app handling document extraction
2. **API server** (port 5679) – Express server that calls the extraction service via HTTP
3. **Vite dev server** (port 5678) – Frontend

The extraction service has its own venv at `extraction-service/venv`. To run it manually:

```bash
cd extraction-service
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 9000
```

To use a remote extraction service, set `EXTRACTION_SERVICE_URL` in `.env`.

## Quick Start

Run `./startup.sh` to start all services (extraction, API, frontend).

## Troubleshooting

### LibreOffice not found

```bash
# Check if installed
which soffice

# If not found, add to PATH
export PATH="/Applications/LibreOffice.app/Contents/MacOS:$PATH"
```

### Poppler not found

```bash
# Check if installed
which pdfinfo

# Reinstall if needed
brew reinstall poppler
```

### pdf2image errors

```bash
# Make sure poppler is in PATH
export PATH="/opt/homebrew/bin:$PATH"

# Or reinstall
pip uninstall pdf2image
pip install pdf2image
```

## Directory Structure

After setup, your project should look like:

```
cv-generator/
├── .env                    # Your API keys (not in git)
├── extraction-service/     # Python extraction microservice
│   ├── venv/               # Extraction service venv
│   └── app/                # FastAPI app
├── node_modules/           # Node dependencies
├── scripts/                # Node.js scripts (effect.*.js)
├── images/                 # Generated slide images
└── ...
```

## Next Steps

1. Create agent registry: `agents/registry.yaml`
2. Write agent prompts in `prompts/`
3. Build orchestrator in `orchestrator/`
4. Start development server: `npm run dev`
