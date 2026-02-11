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

### 2. Python Setup

```bash
# Create virtual environment (recommended)
python3 -m venv venv
source venv/bin/activate

# Install Python dependencies
pip install -r requirements.txt

# Verify
pip list | grep pdf2image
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

# OpenAI API Key (for slide transcription)
OPENAI_API_KEY=your_openai_key_here

# OpenRouter API Key (for other agents)
OPENROUTER_API_KEY=your_openrouter_key_here
```

## Quick Start

### Test PPTX Conversion

```bash
# Activate Python virtual environment
source venv/bin/activate

# Test conversion script
python scripts/convert_pptx_to_images.py path/to/your/file.pptx images/test
```

Expected output:
```
Converting PPTX to PDF: file.pptx
  ✓ PDF created: file.pdf
Converting PDF to images: file.pdf
  ✓ Saved: slide_001.jpg
  ✓ Saved: slide_002.jpg
  ...
✅ Success!
```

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
├── venv/                   # Python virtual environment
├── node_modules/           # Node dependencies
├── scripts/                # Conversion scripts
│   └── convert_pptx_to_images.py
├── images/                 # Generated slide images
├── temp/                   # Temporary PDF files
└── ...
```

## Next Steps

1. Create agent registry: `agents/registry.yaml`
2. Write agent prompts in `prompts/`
3. Build orchestrator in `orchestrator/`
4. Start development server: `npm run dev`
