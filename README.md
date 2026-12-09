# Football Analytics Dashboard

A full-stack web app for exploring football matches: pick a match from a Flashscore-style list and open an interactive dashboard with xG, shot maps, pass networks, heatmaps and more.

It combines **StatsBomb Open Data** (detailed event data for thousands of historical matches) with **ESPN** (today's and recent matches from 28 leagues) behind one Python API and one React frontend.

> **Try it:** the 2022 World Cup final (Argentina 3–3 France) is the first featured match on the start page.

---

## Screenshots

> _Add your screenshots to [`docs/screenshots/`](docs/screenshots/) and they will show up here._

| Match list | Match overview | Shot analysis |
|---|---|---|
| ![Match list](docs/screenshots/home.png) | ![Overview](docs/screenshots/overview.png) | ![Shot analysis](docs/screenshots/shot-analysis.png) |

---

## Features

- **Unified match list** – one list of matches from every source, grouped by competition, with the data source shown under each match. Filter by **date** (day by day or with a date picker) and by **competition**.
- **Featured finals** – World Cup, Euro and Champions League finals with full event data, pinned at the top.
- **Match dashboard** with 10 analysis pages:
  - Overview (score, key stats, shot map, xG flow, top players, goalkeepers)
  - xG timeline, shot analysis (distance, body part, zones, halves)
  - Pass network, player heatmaps, top performers
  - Duels & pressure, defensive actions, set pieces, momentum
- **Live scores** – live, finished and upcoming matches from 28 ESPN leagues.
- **Source-aware pages** – each data source reports what it can provide; pages that a source can't support are locked with a clear explanation instead of failing.
- **Smart linking** – a finished ESPN match that also exists in StatsBomb opens with full analysis.
- **Shareable URLs** – every match has its own URL (e.g. `/match/statsbomb/3869685/shot-analysis`), so refreshing or sharing a link reopens the same page.
- **StatsBomb archive** – browse all 3,400+ open-data matches by competition and season.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 · Vite 8 · React Router 7 · Recharts 3 |
| Backend | Python 3.11+ (developed on 3.14) · FastAPI · Uvicorn · Pandas · statsbombpy · httpx |
| Data | StatsBomb Open Data · ESPN public API · (optional) Understat, football-data.org |
| Quality | pytest (29 tests) · ESLint |

---

## How It Works

```
Browser (React)  ──HTTP/JSON──▶  FastAPI backend  ──▶  StatsBomb · ESPN · Understat · football-data.org
   pages, charts                  analysis + caching
```

**One match format for every source.** ESPN and StatsBomb describe matches in completely different shapes. `GET /api/feed` converts both into one common format (teams, score, date, competition, status, source), so the frontend shows a single list without caring about where a match comes from.

**Source routing by match ID.** Every analysis endpoint takes one integer `match_id`; the backend picks the source from its range:

| Range | Source | Native ID |
|-------|--------|-----------|
| `1 – 49 999 999` | StatsBomb | same as `match_id` |
| `50 000 000 – 89 999 999` | Understat | `match_id − 50 000 000` |
| `90 000 000+` | football-data.org | `match_id − 90 000 000` |
| ESPN | ESPN API | addressed by `league_id` + `match_id`, marked with `?source=espn` |

ESPN event IDs are small numbers that would fall into the StatsBomb range, so ESPN matches are always marked explicitly.

**Feature availability.** `GET /api/match/{id}/available-features` tells the frontend which pages a match supports (`full`, `partial` or `unavailable`). The sidebar locks unavailable pages, and a `FeatureGate` component stops them before any data is requested.

**Caching.**

| What | Where | Lifetime |
|------|-------|----------|
| StatsBomb match events | in memory, LRU (max 50 matches) | 24 h |
| ESPN live / today's scores | JSON files on disk | 60 s |
| ESPN other days | JSON files on disk | 1 h |
| Finished ESPN matches | JSON files on disk | 24 h |
| StatsBomb match index | `backend/statsbomb_cache.json` | built once |

---

## Run It Locally (Windows)

**Requirements:** [Python 3.11+](https://www.python.org/downloads/) and [Node.js 18+](https://nodejs.org/).

### 1. Backend (terminal 1)

```powershell
cd backend
py -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

- If PowerShell refuses to run `Activate.ps1`, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once.
- API docs are generated automatically at <http://localhost:8000/docs>.
- The first time a StatsBomb match is opened, its events are downloaded (a few seconds). After that it is served from the cache.

### 2. Frontend (terminal 2)

```powershell
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173>.

### Optional settings

| Variable | Where | Default | Purpose |
|----------|-------|---------|---------|
| `VITE_API_URL` | `frontend/.env` | `http://localhost:8000` | Backend address |
| `ALLOWED_ORIGINS` | environment of the backend | `http://localhost:5173,http://127.0.0.1:5173` | CORS origins |
| `FOOTBALL_DATA_API_KEY` | environment of the backend | – | Enables football-data.org |

### Tests and checks

```powershell
cd backend;  .venv\Scripts\python -m pytest -q
cd frontend; npm run lint; npm run build
```

---

## API

| Endpoint | Description |
|----------|-------------|
| `GET /api/feed?date=YYYYMMDD` | Unified match list for one day + featured matches |
| `GET /api/competitions` | StatsBomb competitions |
| `GET /api/matches?competition_id=&season_id=` | StatsBomb matches of a season |
| `GET /api/match/{id}` | Overview data |
| `GET /api/match/{id}/available-features[?source=espn]` | Which pages the match supports |
| `GET /api/match/{id}/shot-analysis` | Shots and xG breakdown |
| `GET /api/match/{id}/pass-network` | Pass network nodes and edges |
| `GET /api/match/{id}/heatmap` | Player touch heatmaps |
| `GET /api/match/{id}/player-stats` | Per-player stats |
| `GET /api/match/{id}/pressure` | Pressures and duels |
| `GET /api/match/{id}/defensive` | Tackles, interceptions, clearances |
| `GET /api/match/{id}/set-pieces` | Corners and free kicks |
| `GET /api/match/{id}/momentum` | Rolling momentum |
| `GET /api/live/leagues` | ESPN leagues |
| `GET /api/live/scoreboard?league_id=&date=` | ESPN matches of one league and day |
| `GET /api/live/recent?league_id=` | ESPN matches ±7 days |
| `GET /api/live/match/{league_id}/{match_id}` | ESPN match details |
| `GET /api/find-match?home_team=&away_team=&date=` | Find a match in StatsBomb |
| `GET /health` | Health check |

---

## Project Structure

```
backend/
├── main.py                  FastAPI app: routes, CORS, error handling
├── config.py                Which features each data source supports
├── services/
│   ├── feed_service.py      Unified match list (ESPN + StatsBomb → one format)
│   ├── match_service.py     StatsBomb analysis with Pandas (xG, passes, shots…)
│   ├── espn_service.py      ESPN scores and match details (httpx, retries)
│   └── match_index.py       Index of all StatsBomb matches for lookups
├── data_sources/
│   ├── resolver.py          Picks the data source from a match ID
│   ├── cache.py             File-based JSON cache with expiry (TTL)
│   ├── understat.py         Understat adapter
│   └── football_data_org.py football-data.org adapter
└── tests/                   pytest: services, cache, feed, API smoke tests

frontend/src/
├── App.jsx                  Routes: /, /archive, /match/...
├── api/matchApi.js          All calls to the backend
├── context/MatchContext.jsx The currently open match + its features
├── hooks/useFetch.js        Loading / error / data state for a request
├── components/              Sidebar, MatchLayout, FeatureGate, charts…
├── pages/                   Home (match list), archive and the 10 analysis pages
└── utils/                   Match URLs, team abbreviations
```

---

## Limitations

- **ESPN matches** only include the score, team statistics and key events, so only the Overview page is available for them. The deep analysis pages need StatsBomb event data.
- **StatsBomb Open Data** is a free selection of competitions, not every match ever played.
- ESPN's API is public but undocumented and may change.

---

## Data Credits

Event data provided by [StatsBomb Open Data](https://github.com/statsbomb/open-data). Live scores from ESPN's public API.
