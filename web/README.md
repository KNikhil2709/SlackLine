# SlackLine web

React + Vite + TypeScript + Tailwind. Talks to the SlackLine API (`POST /trips`, `GET /trips/:id`, `DELETE /trips/:id`).

## Run it

```bash
cd web
npm install
cp .env.example .env.local     # then edit it
npm run dev                    # http://localhost:5173
```

Two ways to point it at your API (see `.env.example`):

| Setting | When |
|---|---|
| `VITE_API_URL=<ApiUrl>` | After the CORS change is deployed (`npx cdk deploy -c stage=<you>` from the repo root) |
| `API_PROXY_TARGET=<ApiUrl>` and no `VITE_API_URL` | Works immediately: Vite forwards `/api/...` for you, no CORS needed |

The demo page and the landing page need no API at all.

## Other commands

```bash
npm run build      # typecheck + production build into dist/
npm test           # unit tests for validation and helpers
```

## What is where

```
src/pages/        Landing, Plan (form + email confirmation), TripStatus, MyTrips, Demo, How
src/components/   StatusBoard, JourneyTimeline, SlackGauge, SlackExplainer, FogScene...
src/lib/          api.ts, validate.ts, trips.ts (localStorage), demoScript.ts, format.ts (IST)
src/i18n/         English and Hindi strings (missing Hindi falls back to English)
```

## Honest limits

- No alert history, login or live train positions: the API has none, so the UI doesn't pretend.
- "Checked" times are when your browser last fetched the status, not when the train data changed.
- Trips are remembered in this browser only (localStorage). The full email is never stored.
- `allowOrigins: ["*"]` on the API is for the demo. Tighten it before a public launch.
