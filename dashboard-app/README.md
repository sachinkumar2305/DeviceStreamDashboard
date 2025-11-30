# Device Stream Dashboard — one‑page README

This project implements a small full-stack dashboard for the LimelightIT Device Stream Challenge.

What it shows
- Live / replay modes (SSE at /stream or replay-data endpoint)
- KPIs computed over a sliding visible window (default 5 minutes): Uptime%, Idle%, Off%, Avg kW, Energy (kWh window), PF average, Throughput (units/min), and Phase imbalance %
- Charts: kW trend + aligned state band, phase currents, and count rate
- Gap detection (badge shows “No data >10 s” if stream stops)
- CSV export for visible window
- 3 auto-insights: peak 15-min avg kW, idle stretches, low PF windows

How to run (development)
1. Start the sample SSE + replay server

```powershell
cd dashboard-app/server
npm install
npm start
```

2. Start the client in dev mode (Vite)

```powershell
cd dashboard-app/client
npm install
npm run dev
```

3. Open the client (Vite will show the dev URL in the terminal; defaults to http://localhost:5173) and pick Replay or Live.

How to run (production-like)
1. Build the client

```powershell
cd dashboard-app/client
npm run build
```

2. Serve with the server (server will serve files from ../client/dist)

```powershell
cd dashboard-app/server
npm start
```

KPIs and method notes
- Uptime / Idle / Off %: computed as sum of sample intervals in the visible window with state === RUN/IDLE/OFF divided by the window length.
- Avg kW: arithmetic mean of kw across visible samples.
- Energy (kWh): max(kwh_total) − min(kwh_total) in the window (uses the energy register).
- PF average: arithmetic mean across RUN + IDLE samples.
- Throughput: (Δcount_total) ÷ (window minutes), plus a rolling 60s counts display in the UI.

Auto-insights implemented
1) Peak 15-min rolling average of kw (reports peak value and timestamp) — shown in the UI.
2) Idle stretches detection — identifies contiguous IDLE spans ≥ 5 minutes in this demo dataset (threshold relaxed from 30 min to 5 min because sample is 20 min).
3) Low PF windows: contiguous spans where pf < 0.8 for ≥ 5 minutes.

Next steps & deploy notes
- Lighthouse target: aim for Desktop ≥90. Minor performance/a11y improvements may be required. The UI uses semantic elements and simple styles to reach good scores.

Note about Live SSE on Vercel
--------------------------------
Vercel runs serverless (short-lived) functions and doesn't support long-lived TCP connections required for a persistent SSE stream (/stream) from the included Express server. For deployments to Vercel:

- The app uses an API endpoint `/api/replay-data` (included in the repo) to serve the JSONL as a JSON array — this allows the deployed frontend to use the **Replay** functionality on Vercel.
- For a live SSE demo (1 msg/sec), run the provided Node server locally (or host the server on a platform that supports long-lived processes like Render/Heroku/Railway/VM) and point the frontend to that host's `/stream` URL.

If you want a true "live" experience on the hosted URL, deploy `dashboard-app/server` to a service that supports long-running Node processes and update the frontend to use that SSE origin.

Files of interest
- server/index.js — SSE and replay endpoints, serves built client
- client/src — React + Recharts dashboard
- Challange/Challange — original data pack (device_stream_20min.jsonl, schema_v2.json, README_ONE_PAGER.md, replay.html)
# Device Stream Dashboard — One page

This repository demonstrates a small dashboard that visualises a 1 Hz device telemetry stream (live SSE or replay from JSONL). It includes a Node server (SSE + replay) and a Vite + React frontend with charts, KPIs and auto-insights.

What to show (requirements):
- KPIs computed over the visible window (default 5 min) — uptime/idle/off %, avg kW, energy (kWh), PF avg, throughput (units/min), phase imbalance.
- Charts: kW trend + state markers, current per phase, throughput sparkline.
- Gap detector (No data > 10s badge).
- CSV export for visible window.
- 3 insights: peak 15-min avg kW, idle stretches, low-pf window detection.

Run locally (developer):
1. Open two shells.
2. Start the server (serves SSE and replay endpoints):

   cd dashboard-app/server
   npm install
   npm start

3. Start the client in dev mode (hot reload):

   cd dashboard-app/client
   npm install
   npm run dev

Production build + run (serve client from server):
1. cd dashboard-app/client && npm run build
2. copy the generated `dist` folder into `dashboard-app/server/client/dist` (or from server working directory run build output)
3. cd dashboard-app/server && npm start

Notes / deliverables for submission:
- Live URL (if deployed) + GitHub link
- Project ZIP (the full repository)
- Lighthouse Desktop screenshot
- Answers for the test form (one flaw, one good point, confidence %, guess attempts)

I implemented the server SSE endpoint (/stream), a replay endpoint (/replay-data), and a client with replay + live toggles, KPIs, charts and insight detection.
