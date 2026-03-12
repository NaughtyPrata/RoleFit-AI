# Extraction Microservice

HTTP API for document extraction used by the CV Generator. Handles:

- **JD PDF** → plain text
- **PPTX text** → slide transcriptions (profile_builder format)
- **Portrait** → first suitable image from PPTX as JPEG
- **DOCX (GovTech 24014 template)** → structured 24014 sections

## Endpoints

| Method | Path                 | Description                                                    |
| ------ | -------------------- | -------------------------------------------------------------- |
| GET    | `/health`            | Health check                                                   |
| POST   | `/extract/jd`        | Extract text from PDF (multipart: `file`)                      |
| POST   | `/extract/pptx-text` | Extract text from PPTX (multipart: `file`)                     |
| POST   | `/extract/portrait`  | Extract portrait from PPTX (multipart: `file`)                 |
| POST   | `/extract/pptx-full` | Extract text + portrait in one parse (faster when both needed) |
| POST   | `/extract/docx-24014` | Extract GovTech 24014 sections from DOCX (multipart: `file`)  |

## Run

```bash
# Create venv and install
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Start server (default port 9000)
uvicorn app.main:app --host 0.0.0.0 --port 9000
```

Or use `./run.sh` from this directory.

## Configuration

The main app connects via `EXTRACTION_SERVICE_URL` (default: `http://localhost:9000`).
