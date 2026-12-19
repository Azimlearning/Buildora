<img src="frontend/public/favicon.svg" width="56" alt="Buildora mark" />

# Buildora.

[![Live demo](https://img.shields.io/badge/Live%20demo-buildora--demo.vercel.app-f97316)](https://buildora-demo.vercel.app)

> **AI-powered construction project management platform for Malaysian construction projects.**
> Built for UM Hackathon 2026 — automated compliance, monitoring, and reporting across a 5-agent pipeline.

---

## 📄 Submission Documents

All hackathon submission documents are in the [`Submission_documents/`](./Submission_documents/) folder:

| Document | File |
|----------|------|
| 📑 **Slides (Pitch Deck, PDF)** | [`Buildora AI for Malaysia Construction..pdf`](./Submission_documents/Buildora%20AI%20for%20Malaysia%20Construction..pdf) |
| 📋 **PRD** *(Product Requirements Document)* | [`Buildora_PRD_latest.docx.pdf`](./Submission_documents/Buildora_PRD_latest.docx.pdf) |
| 🏛️ **SAD** *(System Analysis Document)* | [`Buildora_System_Analysis_Document_latest.docx.pdf`](./Submission_documents/Buildora_System_Analysis_Document_latest.docx.pdf) |
| 🧪 **QATD** *(QA & Testing Document)* | [`Buildora_QA_Testing_Document_latest.docx.pdf`](./Submission_documents/Buildora_QA_Testing_Document_latest.docx.pdf) |

---

## 🌐 Hosted demo

**[buildora-demo.vercel.app](https://buildora-demo.vercel.app)**: the real interface with two sample projects. The agents' results
(extraction, schedule alerts, CIDB compliance, reports) are replayed from recordings of the real backend; the project chat
is live on free AI models (rate-limited). Nothing a visitor does is stored. A short intro and a guided tour open on the first
visit. How it is built and re-recorded: [`demo/README.md`](./demo/README.md).

---

## 🚀 Quick Start

**Prerequisites:** Python 3.10+, Node.js 20+, a Firebase project (service-account JSON), and optionally
[Tesseract OCR](https://github.com/tesseract-ocr/tesseract) for scanned PDFs.

```bash
# 1. Clone the repository
git clone https://github.com/Azimlearning/Buildora.git
cd Buildora

# 2. Set up environment
cp .env.example .env
# Edit .env with your keys (see Environment Variables below)
# Put your Firebase service-account file at ./firebase-credentials.json

# 3. Install backend dependencies
pip install -r requirements.txt

# 4. Start Backend (Terminal 1) — run from the project root
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000

# 5. Start Frontend (Terminal 2)
cd frontend
npm install
npm run dev
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| Swagger Docs | http://localhost:8000/docs |

**Run the tests** (from the project root): `python -m pytest` (fully offline: mock database, no Telegram/OpenAI calls)

> No GLM key? Set `GLM_FALLBACK_MODE=true` and Agent A uses rule-based extraction instead.

> **Docker:** `docker-compose.yml` and the Dockerfiles are early scaffolding and are not maintained
> (they reference Postgres/Redis/MinIO, which the app no longer uses). Use the local setup above.

---

## 👥 Team Members & Responsibilities

| Member | Component | Branch |
|--------|-----------|--------|
| **[Azim (Chip)](https://github.com/Azimlearning)** | Backend + Orchestrator + Agent A | `azim` |
| **[Farah](https://github.com/farahjayy)** | Frontend + Agent D + UI/UX | `farah` |
| **[Khaidhir](https://github.com/Aidirrr)** | Firebase + Agent B (Monitor) | `khaidhir` |
| **[Harry](https://github.com/hafizmnazman)** | Agent E (Alerts) + CIDB data | `development` |
| **Aliasya** | Agent C (Compliance logic) | `aliasya` |

---

## 🏛️ Architecture

```
PM Browser → React Frontend → FastAPI Backend → LangGraph Orchestrator
                                                        ↓
                        ┌───────────────────────────────┼────────────────────┐
                        ↓                               ↓                    ↓
                    Agent A                         Agent B             Agent C
                (Doc Reader)                      (Monitor)          (Compliance)
                        ↓                               ↓                    ↓
                        └───────────────────────── Agent D ──────────── Agent E
                                                  (Alerts)             (Reports)
                                                      ↓                    ↓
                                                  Telegram            PDF + XLSX
                                                      └──── Firebase ──────┘
```

---

## 🤖 System Components

| Agent | Role | Key Tech |
|-------|------|----------|
| **Agent A** | PDF/DOCX parsing & field extraction | pdfplumber, PyMuPDF, Tesseract OCR, python-docx, Z.AI GLM |
| **Agent B** | Delay & cost variance monitoring (>3 days, >8%) | Firebase Realtime DB |
| **Agent C** | CIDB / DBKL compliance scoring | Rule-based checklist + GLM fallback |
| **Agent D** | Alerts & reminders | Telegram Bot API |
| **Agent E** | Report generation — branded PDF + XLSX | ReportLab, OpenPyXL |
| **Orchestrator** | LangGraph state machine coordinating all 5 agents | LangGraph |
| **Chat** | AI assistant for project Q&A | OpenAI (`OPENAI_CHAT_MODEL`, default gpt-3.5-turbo) |

**In the app:** upload documents → watch the five agents work live (each agent is a little hard-hat mascot) →
**Overview** (health, compliance, alerts, schedule at a glance) · **Schedule** (milestones, record actual finish dates) ·
**Alerts** · **Compliance** (DBKL/CIDB checklist by section) · **Reports** (PDF summary + Excel cost tracker) · **Chat**.

**Databases:**
- **Firebase Firestore** — Project records & metadata
- **Firebase Realtime Database** — Shared inter-agent state store
- **Firebase Storage** — Document storage

---

## 🗂️ Project Structure

```
Buildora/
├── backend/
│   ├── agents/
│   │   ├── agent_a/         # Doc reader & field extractor
│   │   ├── agent_b/         # Project monitor
│   │   ├── agent_c/         # Compliance checker
│   │   ├── agent_d/         # Alerts & Telegram
│   │   ├── agent_e/         # PDF + XLSX report generator
│   │   ├── contracts.py     # Shared state & agent I/O types
│   │   └── orchestrator.py  # LangGraph pipeline
│   ├── api/                 # REST endpoints (upload, projects, reports, chat, ...)
│   ├── core/                # Config, Firebase, GLM and storage clients
│   └── tests/               # pytest suite
├── frontend/
│   └── src/
│       ├── components/      # UI components (Chat, Pipeline, Reports...)
│       ├── pages/           # Home, Project pages
│       └── api/             # API client
├── Submission_documents/    # 📋 Hackathon deliverables (slides, PRD, SAD, QATD)
├── Ref documents/           # Planning docs, quickstart, testing notes, sample documents
├── knowledge_base.json      # CIDB domain knowledge
├── requirements.txt         # Backend dependencies
└── .env.example             # Environment variable template
```

---

## 🔑 Environment Variables

Copy `.env.example` to `.env` and fill in:

```env
# Z.AI (GLM) — field extraction
GLM_API_KEY=your_key_here
GLM_API_URL=https://api.z.ai/api/paas/v4/chat/completions
GLM_MODEL=glm-4-flash
GLM_FALLBACK_MODE=false      # true = skip GLM, use rule-based extraction

# Firebase
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CREDENTIALS=./firebase-credentials.json
FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com

# OpenAI (Chat feature)
OPENAI_API_KEY=your_key_here

# Telegram (Agent D alerts, optional)
TELEGRAM_BOT_TOKEN=your_token
TELEGRAM_CHAT_ID=your_chat_id

# Demo only: show sample alerts when a project has none
USE_DEMO_ALERTS=false
```

If the frontend talks to an API that isn't on `localhost:8000`, set `VITE_API_BASE_URL` in `frontend/.env.local`.

---

## 🌐 API Endpoints

Full interactive docs at `/docs`. Main routes:

```
GET    /                                       # Health check
POST   /api/upload                             # Upload documents and start the agent pipeline
GET    /api/agent-stream/{job_id}              # Server-sent events: live pipeline progress
GET    /api/projects                           # List projects
POST   /api/projects                           # Create project
GET    /api/projects/{id}                      # Project details
DELETE /api/projects/{id}                      # Delete project
GET    /api/projects/{id}/alerts               # Monitoring alerts
GET    /api/projects/{id}/documents            # Uploaded documents
GET    /api/projects/{id}/health               # Health score
GET    /api/milestones/{id}                    # Project milestones (from schedule documents)
POST   /api/milestones                         # Add a milestone (re-runs monitoring)
PATCH  /api/milestones/{id}/{milestone_id}     # Record actual finish / status (re-runs monitoring)
GET    /api/compliance/{id}                    # CIDB compliance result
POST   /api/reports/{id}/generate              # Generate PDF + XLSX reports
GET    /api/reports/{id}/download/{pdf|xlsx}   # Download a report
POST   /api/chat                               # AI project assistant
GET    /api/notifications/{id}                 # Project notifications
POST   /api/kb/query                           # Query the CIDB knowledge base
```

---

## 🛠️ Tech Stack

**Backend:** FastAPI · Python 3.10+ · LangGraph · pdfplumber · PyMuPDF · Tesseract OCR · ReportLab · OpenPyXL · Z.AI GLM · OpenAI

**Frontend:** React 19 · Vite 8 · Tailwind CSS 4 · React Router 7 · lucide-react

**Infrastructure:** Firebase (Firestore · Realtime DB · Storage)

---

## 🐛 Troubleshooting

**Backend won't start:**
```bash
# Make sure you're running from the project ROOT, not /backend
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

**Firebase connection errors:**
- Confirm `firebase-credentials.json` is in the project root
- Check `FIREBASE_PROJECT_ID` in `.env` matches your Firebase project

**GLM API 401 errors:**
- Your key was likely activated via Google/GitHub SSO instead of the invitation email
- Use another team member's activation link, or set `GLM_FALLBACK_MODE=true`

**Chat says the assistant isn't configured:**
- Add `OPENAI_API_KEY` to `.env` and restart the backend

---

## 📜 License

Proprietary — UM Hackathon 2026

## 💬 Support

- Architecture questions → Check `Ref documents/`
- Git issues → Ask Azim
- Bugs → Open a GitHub Issue
