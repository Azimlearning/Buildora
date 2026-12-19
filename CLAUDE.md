# Buildora — notes for AI coding assistants

Closed hackathon project (UM Hackathon 2026). Prefer small, safe fixes over refactors.

## Run
- Backend (from repo root, not `backend/`): `uvicorn backend.main:app --reload --port 8000`
- Frontend: `cd frontend && npm install && npm run dev` (http://localhost:5173)
- Tests: `python -m pytest` (from repo root; ~15 s, no network needed with `GLM_FALLBACK_MODE=true`)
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

## Rules
- Never commit `.env`, `firebase-credentials.json` or `buildora-*-firebase-adminsdk-*.json`. The repo is public.
- Uploads are written under `uploads/<project_id>/`; keep `project_id` validated (see `backend/api/upload.py`).
- The frontend calls the API cross-origin (5173 → 8000). Download files via fetch + blob, not `<a download>` links.
