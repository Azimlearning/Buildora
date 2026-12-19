# Buildora hosted demo

**Live:** https://buildora-demo.vercel.app (Vercel project `buildora`, root directory `frontend/`, deploys on every push to `main`; `buildora.vercel.app` belongs to someone else)

## What is real and what is replayed

| Part | In the hosted demo |
|---|---|
| UI | The real React app, built with `VITE_DEMO=1` and `VITE_API_BASE_URL=/demo-api` |
| Agent pipeline, extraction, schedule alerts, compliance, notifications, reports (PDF/XLSX/CIDB docs) | **Replayed** from recordings of the real FastAPI backend on two sample projects (`Ref documents/test docs/`): `frontend/demo-data/` |
| Pipeline animation | Replayed live stream (SSE) with its recorded timing. Recorded with `BUILDORA_DEMO_STEP_DELAY=1.2` so each agent is visible; results are unaffected |
| Project chat | **Live** (`frontend/api/chat.ts`) on OpenRouter **free models only**; context = the backend's own prompt for that project (`GET /api/chat/context/<id>`, recorded) |
| Uploads, edits, deletes | Refused with a message (nothing is stored) |

Chat guards: only `:free` models (plus `openrouter/free`), tried in groups of 1 + 3 fallbacks; per-visitor limits of
5/minute, 20/hour, 40/day, plus 500/day per instance; questions capped at 1,000 characters; only the two sample projects.
Limits are counted in function memory (verified on Vercel: the 6th request in a minute gets 429). The OpenRouter key is a
**sensitive** Vercel env var (`OPENROUTER_API_KEY`), never in the browser bundle, and has a $5 spend cap on OpenRouter.

## Files

- `demo/plan.json`: the recorded requests (written by the recording script)
- `frontend/demo-data/`: recordings + `routes.json` index
- `frontend/api/demo.ts` + `frontend/demo-server/`: replay function (from `azimskill:livehostdemo`)
- `frontend/api/chat.ts`: live chat function
- `frontend/vercel.json`: rewrites (`/demo-api/api/chat` → chat, `/demo-api/*` → replay, SPA fallback), function files
- `frontend/src/demo/`: demo flag, recorded sample list, onboarding (intro, 9-chapter tour, "Hosted demo" pill)
- `frontend/public/onboarding/`: tour engine (`azimskill:onboardingv2`)

Everything is behind `VITE_DEMO=1`: a normal `npm run dev` / `npm run build` behaves exactly as before.

## Re-record

1. Start the backend offline on throwaway data (no Firebase, Telegram or AI keys):
   ```bash
   FIREBASE_CREDENTIALS=/tmp/none.json BUILDORA_MOCK_DB=/tmp/rec/db.json BUILDORA_UPLOAD_DIR=/tmp/rec/up \
   TELEGRAM_BOT_TOKEN= OPENAI_API_KEY= OPENROUTER_API_KEY= GLM_FALLBACK_MODE=true DEBUG=true \
   BUILDORA_DEMO_STEP_DELAY=1.2 uvicorn backend.main:app --port 8000
   ```
2. Delete `frontend/demo-data/`, then run the recording driver (uploads each sample set, records its live pipeline stream,
   generates reports, records every request in `demo/plan.json` with `azimskill:livehostdemo`'s `record.py`, and writes
   `frontend/src/demo/samples.json`).
3. Read the recordings: no errors, no personal data, no server paths (the pipeline's completion event only sends a summary).

## Deploy

```bash
cd frontend
vercel deploy --target preview      # check with: vercel curl /demo-api/api/projects --deployment <url>
vercel deploy --prod
```
On Windows Git Bash, prefix `MSYS_NO_PATHCONV=1` to any command with an argument starting with `/` (it turned `/demo-api`
into `C:/Program Files/Git/demo-api` once).

## Decisions

- Mode: hybrid (replay everything, live free-model chat), chosen by Azim, 19 Dec 2026.
- Onboarding: every visitor (per browser), demo build only; replay from the "Hosted demo" pill.
  Chapters: Getting around, Your projects, Project overview, Your documents, Schedule, Alerts, Compliance, Reports, Ask the assistant.
- The hackathon submission is tagged `hackathon-submission` (26 Apr 2026).
