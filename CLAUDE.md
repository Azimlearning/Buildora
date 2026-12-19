# Buildora — notes for AI coding assistants

Closed hackathon project (UM Hackathon 2026). Prefer small, safe fixes over refactors.

## Run
- Backend (from repo root, not `backend/`): `uvicorn backend.main:app --reload --port 8000`
- Frontend: `cd frontend && npm install && npm run dev` (http://localhost:5173)
- Tests: `python -m pytest` (from repo root; ~10 s). `backend/tests/conftest.py` forces offline mode
  (mock DB + temp upload dir, Telegram/OpenAI blank) so tests never touch live Firebase or send messages.
- Frontend checks: `npm run lint`, `npm run build`

## Layout
- `backend/agents/` — 5 agents chained by `orchestrator.py` (LangGraph):
  A = document reader, B = schedule/cost monitor, C = CIDB compliance,
  D = Telegram alerts, E = PDF/XLSX reports. Shared types in `contracts.py`.
- `backend/api/` — FastAPI routers, all mounted under `/api`.
- `backend/core/config.py` — the single source of settings; it reads `.env`.
  Read config through `get_settings()`, not `os.getenv` (which does not see `.env`).
- `frontend/src/` — React 19 + Vite 8 + Tailwind 4. Theme tokens live in `src/index.css` (`@theme`);
  there is no `tailwind.config.js`.

## Brand
- Wordmark "Buildora." and the "B." mark: `frontend/src/components/brand/Logo.jsx` (favicon = same mark).
- Agent mascots (same hard-hat blob, prop per job): `brand/AgentMascot.jsx`, crew data in `brand/crew.js`.
- Ink #1c1b18, safety orange #f97316. Body text on light backgrounds no lighter than #6b6860 (contrast).

## Rules
- Never show sample/demo data as if it were the user's (no fake fallbacks on API errors, no hardcoded report rows).
  Show an error or empty state instead. Demo alerts only when `USE_DEMO_ALERTS=true`.
- Never commit `.env`, `firebase-credentials.json` or `buildora-*-firebase-adminsdk-*.json`. The repo is public.
- Uploads are written under `uploads/<project_id>/`; keep `project_id` validated (see `backend/api/upload.py`).
- The frontend calls the API cross-origin (5173 → 8000). Download files via fetch + blob, not `<a download>` links.
