# CV Generator — System Overview

**Audience:** Business stakeholders and technical reviewers  
**Purpose:** Explain how the CV Generator works without diving into implementation details

---

## What It Does

The CV Generator helps **resource managers and recruiters** create **job-specific CVs** for consultants. Instead of manually tailoring each CV to every role, you upload:

1. **The consultant's CV** (PowerPoint format)
2. **The job description** (PDF format)

The system uses AI to extract, match, rewrite, and score the content—producing a tailored CV in under a minute.

---

## User Journey

```mermaid
flowchart LR
    A[Landing Page] -->|Upload CV + JD<br/>Add instructions| B[Processing]
    B -->|AI runs in background| C[Review & Refine]
    C -->|View scores<br/>Regenerate or Accept| D[Final CV]
    D -->|Export PDF| E[Done]
    
    C -.->|Regenerate with feedback| B
    D -.->|Back to edit| C
    D -.->|Generate new CV| A
```

| Screen | What the User Does |
|--------|--------------------|
| **Landing** | Drops consultant CV (.pptx) and job description (.pdf), optionally adds special instructions (e.g. *"Emphasise healthcare experience"*), selects gender for pronouns |
| **Processing** | Sees a progress overlay while the AI works (extraction → tailoring → rewriting → judging) |
| **Review & Refine** | Views the tailored CV and three AI quality scores (Relevance, Narrative, Accuracy). Can regenerate with feedback or accept |
| **Final CV** | Sees the finished CV, can export as PDF, go back to edit, or start a new CV |

---

## Behind the Scenes: The Pipeline

When the user clicks **Generate CV**, five stages run in sequence:

```mermaid
flowchart TD
    subgraph input[" "]
        CV[Consultant CV<br/>PowerPoint]
        JD[Job Description<br/>PDF]
    end

    subgraph stage1["Stage 1: Extraction"]
        E1[Extract text from slides]
        E2[Build master profile<br/>skills, experience, projects]
        E3[Extract portrait photo]
    end

    subgraph stage2["Stage 2: Tailoring"]
        T1[Parse job requirements]
        T2[Create fit plan<br/>match candidate to role]
    end

    subgraph stage3["Stage 3: Rewriting"]
        R1[Rewrite CV content<br/>for this specific role]
        R2[Apply character limits<br/>and layout rules]
    end

    subgraph stage4["Stage 4: Judging"]
        J1[Relevance score]
        J2[Narrative score]
        J3[Accuracy score]
    end

    CV --> E1
    E1 --> E2
    E1 --> E3
    E2 --> T1
    JD --> T1
    T1 --> T2
    T2 --> R1
    R1 --> R2
    R2 --> J1
    R2 --> J2
    R2 --> J3
```

| Stage | What Happens | Business Reason |
|-------|--------------|-----------------|
| **Extraction** | Text is pulled from the PowerPoint slides and turned into a structured profile (skills, experience, projects). A portrait photo is extracted if present. | Ensures we have a clean, consistent source of truth about the consultant. |
| **Tailoring** | The job description is parsed into requirements. The system maps the consultant's profile to those requirements and flags gaps. | Aligns the CV rewrite with what the hiring manager is looking for. |
| **Rewriting** | AI rewrites the CV content for this role, respecting pronouns and any special instructions. | Produces role-specific wording without manual editing. |
| **Judging** | Three AI models independently score the CV for relevance, narrative quality, and factual accuracy. | Gives confidence that the output is appropriate and grounded in the source data. |

---

## AI Components (Simplified)

The system uses several AI models, each with a specific job:

```mermaid
flowchart LR
    subgraph extraction["Extraction"]
        PB[Profile Builder<br/>Llama 3.3]
    end

    subgraph tailoring["Tailoring"]
        JP[JD Parser<br/>Llama 3.3]
        FP[Fit Planner<br/>Llama 3.3]
    end

    subgraph rewrite["Rewrite"]
        CR[CV Rewriter<br/>GPT]
    end

    subgraph judge["Judging"]
        RV[Relevance<br/>GPT]
        RN[Narrative<br/>Claude]
        RA[Accuracy<br/>Gemini]
    end

    PB --> JP
    JP --> FP
    FP --> CR
    CR --> RV
    CR --> RN
    CR --> RA
```

| Component | Role |
|-----------|------|
| **Profile Builder** | Combines slide text into one structured candidate profile. |
| **JD Parser** | Turns the job description into structured requirements and keywords. |
| **Fit Planner** | Maps candidate strengths to the role and identifies gaps. |
| **CV Rewriter** | Writes the tailored CV content to match the job and layout. |
| **Judges** | Three models (GPT, Claude, Gemini) score relevance, narrative, and accuracy. |

*Technical note: Models are configured via `agents/registry.yaml` and can be swapped if needed.*

---

## Data Flow (High Level)

```mermaid
flowchart TB
    subgraph user["User Input"]
        U1[Consultant CV .pptx]
        U2[Job Description .pdf]
        U3[Instructions + Gender]
    end

    subgraph storage["Storage"]
        MP[(Master Profile<br/>One per consultant)]
        VAR[(Variant<br/>One per CV+JD pair)]
        SE[(Slide Extractions)]
    end

    subgraph output["Output"]
        O1[Review page]
        O2[PDF export]
        O3[Tracker code]
    end

    U1 --> MP
    U1 --> SE
    U2 --> VAR
    U3 --> VAR
    MP --> VAR
    VAR --> O1
    VAR --> O2
    VAR --> O3
```

- **Master profile**: Stores the consultant’s full profile (skills, experience, projects). One per consultant.
- **Variant**: Stores a tailored version of that profile for a specific job. One per CV + JD pair.
- **Tracker code**: A short reference code (e.g. `4A7F-2C9B-1E3D`) used to verify when and for whom a CV was generated.

---

## Verify CV Reference

The landing page has a **“Verify CV Reference”** section. Users can enter a tracker code (e.g. from a printed or shared CV) to confirm:

- The candidate’s name
- When the CV was generated

This supports audit and traceability for bid submissions and compliance.

---

## Security & Privacy

- Uploaded files are processed locally on the server.
- The database stores candidate profiles and variants; no raw files are kept long-term beyond processing.
- API keys and secrets live in environment variables (`.env`), not in the codebase.
- Tracker codes are short, non-guessable identifiers for verification only.

---

## Tech Stack (For Technical Audience)

| Layer | Technology |
|-------|------------|
| Frontend | Vanilla JavaScript, Web Components, Vite |
| Backend | Node.js, Express |
| Database | SQLite (better-sqlite3) |
| AI | OpenAI, OpenRouter (Llama, Claude, Gemini) |
| Extraction | Python (python-pptx, pdfplumber) for CV text and JD text |

---

## Summary

The CV Generator automates the creation of job-specific CVs:

1. **Upload** consultant CV + job description  
2. **AI extracts** and structures the content  
3. **AI tailors** and rewrites for the role  
4. **AI judges** the output for quality  
5. **Export** as PDF and verify via tracker code  

This reduces manual work and improves consistency when preparing consultants for multiple opportunities.
