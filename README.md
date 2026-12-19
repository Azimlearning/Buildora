<div align="center">

<img src="docs/readme/logo.svg" width="120" alt="Buildora logo">

# Buildora.

**Upload the paperwork. Five agents do the rest.**<br>
An AI assistant for Malaysian construction projects: it reads contracts, permit applications and schedules, watches delays and costs, checks CIDB / DBKL compliance, raises alerts and writes the reports.

<p>
  <a href="https://buildora-demo.vercel.app"><img src="https://img.shields.io/badge/Live_demo-buildora--demo.vercel.app-f97316?style=for-the-badge&logo=vercel&logoColor=white" alt="Live demo: buildora-demo.vercel.app"></a>
  <a href="https://youtu.be/gdUU8apk978"><img src="https://img.shields.io/badge/Video-Watch_on_YouTube-ff0000?style=for-the-badge&logo=youtube&logoColor=white" alt="Video: watch on YouTube"></a>
  <img src="https://img.shields.io/badge/UM_Hackathon_2026-Finalist%2C_16th_overall-1c1b18?style=for-the-badge" alt="UM Hackathon 2026: Finalist, 16th overall">
  <img src="https://img.shields.io/badge/Tests-51_passing-2ea44f?style=for-the-badge" alt="Tests 51 passing">
</p>

<sub>built with</sub>

<p>
  <img src="https://img.shields.io/badge/React_19-20232a?style=flat&logo=react&logoColor=61dafb" alt="React 19">
  <img src="https://img.shields.io/badge/Vite_8-646cff?style=flat&logo=vite&logoColor=white" alt="Vite 8">
  <img src="https://img.shields.io/badge/Tailwind_CSS_4-06b6d4?style=flat&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
</p>

<p>
  <img src="https://img.shields.io/badge/Python_3.10%2B-3776ab?style=flat&logo=python&logoColor=white" alt="Python 3.10+">
  <img src="https://img.shields.io/badge/FastAPI-009688?style=flat&logo=fastapi&logoColor=white" alt="FastAPI">
  <img src="https://img.shields.io/badge/Pydantic_v2-e92063?style=flat&logo=pydantic&logoColor=white" alt="Pydantic v2">
  <img src="https://img.shields.io/badge/LangGraph-1c3c3c?style=flat&logo=langchain&logoColor=white" alt="LangGraph">
</p>

<p>
  <img src="https://img.shields.io/badge/Z.AI_GLM-1c1b18?style=flat" alt="Z.AI GLM">
  <img src="https://img.shields.io/badge/OpenRouter-6467f2?style=flat" alt="OpenRouter">
  <img src="https://img.shields.io/badge/OpenAI-412991?style=flat&logo=openai&logoColor=white" alt="OpenAI">
  <img src="https://img.shields.io/badge/Firebase-ffca28?style=flat&logo=firebase&logoColor=black" alt="Firebase">
  <img src="https://img.shields.io/badge/Telegram_Bot-26a5e4?style=flat&logo=telegram&logoColor=white" alt="Telegram Bot">
</p>

<p>
  <img src="https://img.shields.io/badge/pytest-0a9edc?style=flat&logo=pytest&logoColor=white" alt="pytest">
  <img src="https://img.shields.io/badge/Vercel-000000?style=flat&logo=vercel&logoColor=white" alt="Vercel">
</p>

<sub>UM Hackathon 2026 · AI for Malaysian construction · Team DANG WANGI (team 29)</sub>

</div>

---

Construction project managers track milestones across WhatsApp groups, copy figures into Excel and fill CIDB permit forms by hand. The team's pitch deck cites 74% of Malaysian projects missing their deadline, about 40% of a project manager's time going on admin, and 60–70% of CIDB permit submissions rejected the first time. Buildora takes the documents a project already has and turns them into extracted facts, a live schedule, a compliance checklist, alerts and reports, using a pipeline of five agents. Anything it cannot find in the documents is shown as "not found" rather than guessed.

**Try it: [buildora-demo.vercel.app](https://buildora-demo.vercel.app)**. It opens on two sample projects, with a short intro and a guided tour. The agents' results are replayed from recordings of the real backend; the project chat is live on free AI models. Uploads and edits are switched off, and nothing is stored.

<p align="center">
  <a href="https://youtu.be/gdUU8apk978"><img src="docs/readme/video.jpg" width="640" alt="Watch the 40-second Buildora video on YouTube"></a><br>
  <sub>40-second walkthrough: the five agents, the problem, and a real run on the Eco-Green sample project.</sub>
</p>

The state submitted to the hackathon is tagged [`hackathon-submission`](https://github.com/Azimlearning/Buildora/tree/hackathon-submission) (26 April 2026). `main` has since had fixes and the hosted demo added. Repository: [github.com/Azimlearning/Buildora](https://github.com/Azimlearning/Buildora)

## Run it locally

Requirements: Python 3.10+, Node.js 20.19+. Optional: [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) for scanned PDFs and images. With no keys at all it runs on a local JSON database and rule-based extraction (`GLM_FALLBACK_MODE=true`).

```bash
git clone https://github.com/Azimlearning/Buildora && cd Buildora
cp .env.example .env                                    # every variable is explained inside
pip install -r requirements.txt
uvicorn backend.main:app --reload --port 8000           # API, from the repo root
cd frontend && npm install && npm run dev               # web app
```

Open <http://localhost:5173> (API docs at <http://localhost:8000/docs>). Try it with the sample documents in `Ref documents/test docs/`. For the real services, put a Firebase service-account file at `./firebase-credentials.json` and fill in `GLM_API_KEY`, `OPENROUTER_API_KEY` (free models) or `OPENAI_API_KEY`, and optionally the Telegram token.

<details>
<summary>Environment variables</summary>

```env
# Z.AI GLM: field extraction (or set GLM_FALLBACK_MODE=true for rule-based extraction, no key needed)
GLM_API_KEY=your_key_here
GLM_MODEL=glm-4-flash
GLM_FALLBACK_MODE=false

# Project chat: OpenRouter free models (preferred) or OpenAI
OPENROUTER_API_KEY=your_key_here
OPENAI_API_KEY=your_key_here

# Firebase (service-account JSON from the Firebase console; never commit it)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_CREDENTIALS=./firebase-credentials.json
FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com

# Telegram alerts (optional)
TELEGRAM_BOT_TOKEN=your_token
TELEGRAM_CHAT_ID=your_chat_id

# Agent thresholds
DELAY_THRESHOLD_DAYS=3
COST_VARIANCE_THRESHOLD=0.08
```

The full list, with comments, is in [`.env.example`](.env.example). If the API is not on `localhost:8000`, set `VITE_API_BASE_URL` in `frontend/.env.local`.

</details>

## What it does

| | |
|---|---|
| **Reads your documents** | Upload PDF, DOCX, images or pasted text. Agent A pulls out the contractor, client, location, dates, contract value, CIDB grade and registration number, and the milestone table. |
| **Shows the agents working** | A live progress window with the five agents, each reporting what it actually found, step by step. |
| **Tracks the schedule** | Milestones from the schedule document, planned against actual. Delays over 3 days and cost overruns over 8% become alerts. Record a finish date and the alerts and health score update at once. |
| **Raises alerts** | Agent D turns schedule, cost and compliance problems into prioritised alerts, and can send a summary to Telegram. |
| **Checks CIDB / DBKL compliance** | Agent C scores the submission against the 22-item planning-permission checklist, grouped by section, matching English and Malay document names, and checks the contractor's grade against the project value. |
| **Writes the reports** | Agent E produces an executive-summary PDF, an Excel cost tracker and the CIDB stage checklists, all from the project's own data. |
| **Answers questions** | A chat that knows the project's facts, compliance gaps, milestones and alerts. It runs on OpenRouter's free models, or OpenAI. |
| **Scores project health** | One 0–100 score: schedule 40%, cost 35%, compliance 25%. When no spend is recorded, cost says so instead of guessing. |

## Meet the agents

Five agents run in order on every upload. Each one is a little hard-hat mascot in the app, the same creature with a different tool.

<table>
  <tr>
    <td align="center" width="96"><img src="docs/readme/agents/a.svg" width="72" alt="Agent A mascot with a magnifying glass"></td>
    <td><b>Agent A · Document Reader</b><br>Parses PDF, DOCX and image documents and extracts the project fields and milestones.<br><sub>pdfplumber · PyMuPDF · Tesseract OCR · python-docx · Z.AI GLM, or rule-based fallback</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/agents/b.svg" width="72" alt="Agent B mascot with a stopwatch"></td>
    <td><b>Agent B · Schedule Monitor</b><br>Flags milestone delays over 3 days and cost variance over 8%, and detects anomalies in the project data.<br><sub>Firebase · thresholds in <code>.env</code></sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/agents/d.svg" width="72" alt="Agent D mascot with a bell"></td>
    <td><b>Agent D · Alerts &amp; Reminders</b><br>Saves prioritised alerts for the project and sends a summary to Telegram when it is configured.<br><sub>Telegram Bot API · Firestore</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/agents/c.svg" width="72" alt="Agent C mascot with a shield"></td>
    <td><b>Agent C · CIDB Compliance</b><br>Scores the submission against the DBKL planning-permission checklist and checks the contractor's CIDB grade against the project value.<br><sub>Rule-based checklist (English and Malay) · GLM fallback</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/readme/agents/e.svg" width="72" alt="Agent E mascot with a report"></td>
    <td><b>Agent E · Report Generator</b><br>Writes the executive-summary PDF, the Excel cost tracker and the CIDB stage checklists.<br><sub>ReportLab · OpenPyXL · fpdf2</sub></td>
  </tr>
</table>

They run in the order A → B → D → C → E, coordinated by a **LangGraph** state machine (`backend/agents/orchestrator.py`). Separately, the project **chat** answers questions from the project's own data using OpenRouter's free models, or OpenAI.

**Data:** Firebase Firestore holds project records, documents and extracted fields; Firebase Storage holds the uploaded files and generated reports. With no credentials, a local JSON file stands in for both.

## Architecture

<p align="center">
  <img src="docs/readme/architecture.png" width="860" alt="Architecture: the React app calls FastAPI; uploads start a LangGraph pipeline of five agents that write to Firebase; chat goes to OpenRouter or OpenAI">
</p>

<details>
<summary>Diagram source (Mermaid)</summary>

```text
flowchart TB
    subgraph web["Browser · React 19 · frontend/"]
        ui["Projects · Overview · Schedule<br/>Alerts · Compliance<br/>Reports · Chat"]
    end
    subgraph api["FastAPI · backend/api/"]
        up["upload + progress"]
        rest["projects · milestones<br/>compliance · reports · chat"]
    end
    subgraph pipe["LangGraph pipeline"]
        direction LR
        A["A Reader"] --> B["B Monitor"] --> D["D Alerts"] --> C["C CIDB"] --> E["E Reports"]
    end
    fs[("Firebase")]
    glm["Z.AI GLM"]
    tg["Telegram Bot"]
    llm["OpenRouter"]
    ui -- "REST" --> rest
    ui -- "upload + SSE" --> up
    up --> pipe
    pipe --> fs
    pipe -.-> glm
    pipe -.-> tg
    rest --> fs
    rest -- "chat" --> llm
```

</details>

The pipeline runs A → B → D → C → E as a LangGraph state machine, and each agent's result is streamed to the browser as it finishes. The web app, the reports and the chat all read the same stored project record.

## Verified results

Run on 19 December 2026.

| What | Result |
|---|---|
| Backend test suite | **51 passing**, fully offline (`python -m pytest`, about 10 s): mock database, no Telegram or AI calls |
| Sample projects, rule-based mode | Both sets yield contractor, client, location, dates, contract value, CIDB registration and **5 milestones** each; the deliberately late milestone (5 days) is flagged |
| Hosted demo | Live-site checks pass on desktop and phone; the 9-chapter, 23-step tour completes at both sizes, whether you press Next or the highlighted controls |

## Honest limits

These numbers show the app works on the two sample document sets, not that it is accurate on every Malaysian construction document. The sample documents are dummy files written for testing; the demo's results were recorded in rule-based mode (regular expressions tuned on them), and the GLM path is not what the demo shows. Compliance matching looks at document names and extracted labels against curated English and Malay phrases for the planning-permission checklist (stage P2-KM); it does not read a document to confirm it is complete or valid, and other stages are only roughly covered. The health score is a fixed weighting, not validated against real project outcomes. The 74% / 40% / 60–70% figures come from the team's submission deck and were not re-checked here. The free chat models can be slow or busy, and the hosted demo limits each visitor to a few questions. `docker-compose.yml` and the Dockerfiles are early scaffolding and are not maintained.

## Tests

| What | Command |
|---|---|
| Backend (agents, API, reports, chat, pipeline progress) | `python -m pytest` |
| Frontend build | `cd frontend && npm run build` |
| Frontend lint | `cd frontend && npm run lint` (20 findings: 13 in older components that were not restructured, 7 in the vendored tour script `public/onboarding/ob-tour.js`) |

## Deployment

The hosted demo is the `frontend/` folder on Vercel (project `buildora`, Git-connected: every push to `main` redeploys). It is built with `VITE_DEMO=1`, replays the recordings in `frontend/demo-data/` through `frontend/api/demo.ts`, and answers chat in `frontend/api/chat.ts` with per-visitor rate limits. How it works and how to re-record it: [`demo/README.md`](demo/README.md). The full backend is not hosted; run it locally as above.

<details>
<summary>API endpoints</summary>

```text
POST   /api/upload                              upload documents and start the agent pipeline
GET    /api/agent-stream/{job_id}               live pipeline progress (server-sent events)
GET    /api/projects                            list projects            POST /api/projects  create
GET    /api/projects/{id}                       details and health       DELETE /api/projects/{id}
GET    /api/projects/{id}/alerts                alerts
GET    /api/projects/{id}/documents             documents with what was extracted from each
GET    /api/milestones/{id}                     milestones
POST   /api/milestones                          add a milestone (re-runs monitoring)
PATCH  /api/milestones/{id}/{milestone_id}      record actual finish or status
GET    /api/compliance/{id}                     CIDB / DBKL compliance result
GET    /api/notifications/{id}                  notifications
POST   /api/reports/{id}/generate               generate the PDF and Excel reports
GET    /api/reports/{id}/download/{pdf|xlsx}    download a report
POST   /api/chat                                project assistant
```

</details>

<details>
<summary>Troubleshooting</summary>

- **Backend won't start:** run `uvicorn backend.main:app` from the repository root, not from `backend/`.
- **No Firebase credentials:** with `DEBUG=true` the backend falls back to a local `mock_db.json` (git-ignored).
- **GLM returns 401:** set `GLM_FALLBACK_MODE=true` to use rule-based extraction.
- **Chat says it isn't configured or the key was rejected:** add a valid `OPENROUTER_API_KEY` (free models) or `OPENAI_API_KEY` to `.env` and restart.

</details>

## Repository layout

```text
backend/
  agents/        the five agents (agent_a ... agent_e), contracts.py, orchestrator.py (LangGraph)
  api/           FastAPI routers: upload, projects, milestones, compliance, notifications, reports, chat
  core/          settings, Firebase and GLM clients, storage, clock helper
  tests/         pytest suite (runs offline)
frontend/
  src/           React app: pages/, components/ (incl. brand/ for the logo and agent mascots), api/, demo/
  api/ demo-server/ demo-data/ vercel.json   the hosted demo (replay + live chat)
demo/            how the hosted demo is recorded and deployed
docs/readme/     logo and pictures used in this README
Ref documents/   planning notes, quickstart, sample documents (test docs/) and screenshots
Submission_documents/   the hackathon deliverables
knowledge_base.json     CIDB domain knowledge used by chat
chatbot.py       early standalone chatbot prototype (not used by the app)
```

## Documentation

| Doc | What's in it |
|---|---|
| [`Submission_documents/Buildora AI for Malaysia Construction..pdf`](<Submission_documents/Buildora AI for Malaysia Construction..pdf>) | The pitch deck |
| [`Submission_documents/Buildora_PRD_latest.docx.pdf`](Submission_documents/Buildora_PRD_latest.docx.pdf) | Product requirements |
| [`Submission_documents/Buildora_System_Analysis_Document_latest.docx.pdf`](Submission_documents/Buildora_System_Analysis_Document_latest.docx.pdf) | System analysis |
| [`Submission_documents/Buildora_QA_Testing_Document_latest.docx.pdf`](Submission_documents/Buildora_QA_Testing_Document_latest.docx.pdf) | QA and testing |
| [`demo/README.md`](demo/README.md) | The hosted demo: what is replayed, limits, re-recording, deploying |
| [`Ref documents/QUICKSTART.md`](<Ref documents/QUICKSTART.md>) · [`TESTING.md`](<Ref documents/TESTING.md>) · [`PLAN.md`](<Ref documents/PLAN.md>) | Hackathon-time setup, testing and planning notes (some details predate later changes) |
| [`.env.example`](.env.example) | Every setting, with comments |

## Screens

<table>
  <tr>
    <td width="50%"><img src="docs/readme/home.jpg" alt="The Projects page with two sample projects, each showing health and CIDB compliance"><br><sub><b>Projects.</b> Health and CIDB compliance at a glance.</sub></td>
    <td width="50%"><img src="docs/readme/pipeline.jpg" alt="The AI Agent Pipeline window with five hard-hat mascots and their live log"><br><sub><b>The crew at work.</b> Five agents, each reporting what it really found.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/overview.jpg" alt="Project overview with summary tiles and extracted project details"><br><sub><b>Overview.</b> Health, compliance, alerts, schedule, and what Agent A read.</sub></td>
    <td width="50%"><img src="docs/readme/schedule.jpg" alt="Schedule tab listing milestones with planned and actual dates and late badges"><br><sub><b>Schedule.</b> Planned against actual, with days late.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/alerts.jpg" alt="Alerts tab with critical schedule delay and missing-document alerts"><br><sub><b>Alerts.</b> Prioritised, with what happened and what to do.</sub></td>
    <td width="50%"><img src="docs/readme/compliance.jpg" alt="Compliance tab with the score and the checklist grouped by section"><br><sub><b>Compliance.</b> The planning-permission checklist by section.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/readme/reports.jpg" alt="Reports tab with the PDF report, Excel cost tracker and CIDB documents"><br><sub><b>Reports.</b> Executive PDF, Excel tracker and CIDB checklists.</sub></td>
    <td width="50%"><img src="docs/readme/chat.jpg" alt="Project chat answering which milestones are late, with the model named"><br><sub><b>Chat.</b> Answers from the project's own data, naming the model.</sub></td>
  </tr>
</table>

## Team: DANG WANGI

<table>
  <tr>
    <td align="center" width="20%"><img src="docs/readme/azim.png" width="140" alt="Fakhrul Azim"><br><b><a href="https://github.com/Azimlearning">Fakhrul Azim</a></b><br><sub>Backend, orchestrator, Agent A</sub></td>
    <td align="center" width="20%"><img src="docs/readme/farah.png" width="140" alt="Nur Farah Ahmad Nazri"><br><b><a href="https://github.com/farahjayy">Nur Farah Ahmad Nazri</a></b><br><sub>Frontend, Agent D, UI/UX</sub></td>
    <td align="center" width="20%"><img src="docs/readme/khaidhir.png" width="140" alt="Muhammad Khaidhir bin Mohd Razin"><br><b><a href="https://github.com/Aidirrr">Muhammad Khaidhir bin Mohd Razin</a></b><br><sub>Firebase, Agent B</sub></td>
    <td align="center" width="20%"><img src="docs/readme/hafiz.png" width="140" alt="Hafiz Azman"><br><b><a href="https://github.com/hafizmnazman">Hafiz Azman</a></b><br><sub>Agent E, CIDB data</sub></td>
    <td align="center" width="20%"><img src="docs/readme/aliasya.png" width="140" alt="Alia Syahira"><br><b><a href="https://github.com/aliasya">Alia Syahira</a></b><br><sub>Agent C, compliance logic</sub></td>
  </tr>
</table>

## Licence

No open-source licence has been chosen yet, so all rights are reserved: © 2026 Team DANG WANGI.
