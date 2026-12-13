# CYBERESQ-AI

**CYBERESQ-AI** is a full-stack, AI-powered cybersecurity investigation and digital safety platform designed to help both ordinary users and analysts transform scattered, unstructured suspicious evidence (emails, screenshots, messages, PDFs, text logs, and voice recordings) into structured threat assessments, actionable safety recommendations, and downloadable PDF investigation dossiers.

---

## Core Workflow

`Submit Evidence` → `Deterministic Extraction & Validation` → `Gemini AI Investigation` → `Threat Classification & Risk Assessment` → `Actionable Safety Plan` → `Downloadable PDF Report`

---

## Key Features

- **Multi-Format Evidence Triage**:
  - Submit text descriptions (English, Hindi, or mixed Hinglish) alongside screenshots/images (`.png`, `.jpg`, `.jpeg`, `.webp`), `.pdf`, `.txt`, `.eml` emails, and audio recordings (`.mp3`, `.wav`, `.ogg`, `.m4a`, `.aac`, `.flac`).
  - Strict backend validation of extensions, file sizes (max 15 MB/file, 50 MB total, 10 files/case), magic bytes/image decoding, safe UUID-based storage, and graceful handling of corrupted files.
  - Suspicious links are never fetched or opened, and uploaded attachments are never executed.
- **Google Gemini AI Investigation Engine (Backend-Only)**:
  - Uses the official `google-genai` Python SDK with strict Pydantic `response_schema` validation.
  - Produces structured assessments across 15 fields including summary, incident category, risk level (`Critical`/`High`/`Medium`/`Low`), risk score (`0–100`), confidence, extracted indicators, suspicious patterns, evidence-mapped findings, immediate & follow-up actions, unverified claims, and limitations.
  - Prompt-injection defensive framing treats all submitted content as untrusted data.
  - Transparent unavailable state when `GEMINI_API_KEY` is unset (never fabricates AI outputs).
- **Dashboard & Investigations Management**:
  - Live database metrics (total, high-risk, resolved, pending), category & risk distributions, real activity logs, full search, filtering, sorting, status updates, and permanent deletion (including disk evidence cleanup).
- **Threat Intelligence & Action Center**:
  - Organizes extracted URLs, emails, phone numbers, claimed organisations, and repeated suspicious patterns across cases, clearly labeled as unverified local observables.
  - Interactive safety checklist paired with verified official reporting resources (prioritizing India: National Cyber Crime Reporting Portal `cybercrime.gov.in` / Helpline `1930`, Sanchar Saathi Chakshu, RBI CMS `14440`, CERT-In, plus FBI IC3).
- **Investigation Reports**:
  - Downloadable PDF dossiers generated via ReportLab, print-optimized dossier view, and optional revocable read-only share tokens that never expose private uploaded evidence files.
- **English & Hindi Language Support**:
  - UI switcher and per-investigation preferred analysis language (`English` or `Hindi`).

---

## Architecture & Project Structure

```text
CYBERESQ - AI/
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── pytest.ini
│   ├── app/
│   │   ├── main.py              # FastAPI application, CORS, lifespan, error handlers
│   │   ├── config.py            # Environment settings via pydantic-settings
│   │   ├── database.py          # SQLAlchemy engine & session management (SQLite / PostgreSQL-ready)
│   │   ├── models/              # ORM models (Investigation, EvidenceItem, ExtractedIndicator, AIAnalysis, ActionRecommendation, ActivityLog, UserPreference)
│   │   ├── schemas/             # Pydantic request/response & strict Gemini output schemas
│   │   ├── services/            # File processor, indicator extractor, Gemini service, PDF report generator, verified resources
│   │   └── routers/             # Modular REST API routers (/health, /dashboard, /investigations, /threat-intel, /actions, /reports, /settings)
│   └── tests/                   # Pytest suite covering validation, Gemini integration, DB CRUD, and PDF generation
└── frontend/
    ├── .env.example
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── api/                 # Typed API client with upload progress support
        ├── context/             # Global app state (language, health, activity)
        ├── i18n/                # English & Hindi translations
        ├── components/          # Layout, Dropzone, Badges, Modals, Empty/Error states
        └── pages/               # Dashboard, New Investigation, Investigations, Detail, Threat Intel, Action Center, Reports, Print/Shared views, Settings, Help
```

---

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React
- **Backend**: Python 3.11+ (tested on Python 3.14), FastAPI, Pydantic v2, SQLAlchemy ORM, ReportLab, pypdf, Pillow
- **AI**: Official Google Gemini API (`google-genai` SDK)
- **Database**: SQLite (default) with PostgreSQL-ready SQLAlchemy configuration

---

## Installation & Environment Setup

### 1. Clone the repository

```bash
git clone <your-repo-url>
cd "CYBERESQ - AI"
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:
- **Windows (PowerShell)**: `.\.venv\Scripts\Activate.ps1`
- **macOS / Linux**: `source .venv/bin/activate`

Install dependencies:
```bash
pip install -r requirements.txt
```

Configure environment variables:
```bash
cp .env.example .env
```
Edit `backend/.env` and add your official Google Gemini API key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
DATABASE_URL=sqlite:///./cyberesq.db
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> **Security Note**: Never commit `.env`, API keys, or local `storage/` / `*.db` files to Git.

### 3. Frontend Setup

```bash
cd ../frontend
npm install
cp .env.example .env
```

---

## Running the Application

Start both servers in separate terminals:

**Terminal 1 — Backend (FastAPI + Uvicorn):**
```bash
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — Frontend (Vite Dev Server):**
```bash
cd frontend
npm run dev
```

Open **http://localhost:5173** in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

---

## API Documentation

When the backend is running, interactive OpenAPI documentation is available at:
- **Swagger UI**: `http://127.0.0.1:8000/docs`
- **ReDoc**: `http://127.0.0.1:8000/redoc`
- **Health Check**: `GET http://127.0.0.1:8000/api/health`

---

## Testing

### Backend Tests (Pytest)
```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```
Tests cover health checks, empty dashboard states, multi-format evidence uploads (PNG, PDF, EML, TXT, WAV), file type/size rejection, corrupted file handling, mocked Gemini structured output & malformed JSON resilience, threat intel aggregation, action status updates, PDF report generation, and cascading deletion.

### Frontend TypeScript & Production Build
```bash
cd frontend
npx tsc --noEmit
npm run build
```

---

## Deployment Notes

- **Database Migration to PostgreSQL**: Update `DATABASE_URL` in `backend/.env` (e.g., `postgresql+psycopg://user:password@host:5432/cyberesq`) and install `psycopg[binary]`.
- **Frontend Production Build**: Run `npm run build` inside `frontend/` to generate `frontend/dist/`. Set `VITE_API_BASE_URL` in `frontend/.env` to your deployed backend `/api` URL before building, and update `CORS_ORIGINS` in `backend/.env` to match your frontend domain.
- **Storage**: Persist `backend/storage` on a private volume (never expose it via static file hosting).
