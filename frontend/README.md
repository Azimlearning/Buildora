# Buildora — Frontend

React 19 + Vite 8 + Tailwind CSS 4 single-page app for Buildora. See the [root README](../README.md) for the full project.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173 (expects the API on http://localhost:8000)
npm run lint
npm run build    # production build in dist/
```

If the API runs elsewhere, create `frontend/.env.local` with:

```env
VITE_API_BASE_URL=http://your-api-host:8000
```

## Structure

- `src/pages/` — `Home` (project list, upload) and `Project` (project workspace)
- `src/components/` — panels: agent pipeline, chat, compliance, health score, monitoring, notifications, reports
- `src/api/client.js` — API helpers
- `src/index.css` — Tailwind import, theme tokens (`@theme`) and custom animations
