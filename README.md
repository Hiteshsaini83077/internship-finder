# Internship Finder

A full-stack personal web application for **B.Tech students in India** that aggregates tech internships from **Internshala**, **Indeed**, **Naukri.com**, and **public job APIs (Remotive / Arbeitnow)** into a clean developer-style dashboard.

## Features
- **Unified Feed & Smart Filtering:** Filter by domain (`Web Development`, `Python Developer`, `Full Stack`, `AI/ML`, `Data Science`, `Cybersecurity`, `Backend`), work mode (`Remote`, `Hybrid`, `Onsite`), source platform, minimum stipend slider, duration, and sort (`Newest`, `Highest Stipend`, `Best Resume Match`).
- **Plain-English Summaries & Resume Requirements:** Every internship includes a 2-sentence summary, must-have skills, nice-to-have skills, and an actionable resume checklist.
- **Personal Resume Gap Analysis & PDF Upload:** Upload a PDF resume (extracted via **PyMuPDF**) or paste text on `/resume` to auto-populate your saved profile, see live match % badges on every card, and get green/amber/red skill-gap highlights in the detail drawer.
- **AI Resume Tailoring & Cover Note:** Click **Tailor Resume Bullet Points** in the detail drawer to generate 2–3 tailored resume bullets and a 3-sentence cover note (powered by Gemini or a clean template fallback) with one-click **Copy** buttons.
- **Application Tracker (`/tracker`):** Switch between Kanban Board and Table views for `Saved`, `Applied`, `Interviewing`, and `Rejected` applications with personal notes.
- **Search Analytics (`/analytics`):** Summary stat cards (`Total Listings`, `High-Match 70%+`, `Saved`, `Applied`, `Interviewing`), a **Recharts** bar chart of the top 10 requested skills, and a domain-filtered **Skill Gap Priority** list showing what to learn next.
- **Live Scraper Sync & 12-Hour Scheduler (`/api/sync` → FastAPI):** Python FastAPI microservice with **APScheduler** runs automatically every 12 hours, logs sync timestamps/counts/errors into Prisma's `SyncLog`, deduplicates with SHA-256 (`company|title|location`), and displays a live **`Last synced: X ago`** badge in the navbar.
- **New Today Tracking:** Listings posted within the last 24 hours display a **`New Today`** badge and can be isolated with the **`Only New (24h)`** sidebar toggle.
- **Dual Database Support:** PostgreSQL (via Docker Compose) by default, with a one-command SQLite fallback if Docker is not running.
- **Dark / Light Mode Toggle**, loading skeletons, empty states, and toast notifications.

---

## Folder Structure
```text
internship-finder/
├── AGENTS.md
├── docker-compose.yml
├── README.md
├── apps/
│   └── web/                      # Next.js 14 App Router + Prisma + Tailwind + shadcn/ui
│       ├── prisma/
│       │   ├── schema.prisma         # PostgreSQL schema (default)
│       │   ├── schema.sqlite.prisma  # SQLite fallback schema
│       │   └── seed.ts               # Seeds 25 realistic internships
│       └── src/
│           ├── app/
│           │   ├── page.tsx
│           │   ├── tracker/page.tsx
│           │   ├── resume/page.tsx
│           │   └── api/
│           │       ├── internships/route.ts
│           │       ├── internships/[id]/route.ts
│           │       ├── tracker/route.ts
│           │       ├── resume/route.ts
│           │       └── sync/route.ts
│           ├── components/
│           │   ├── FilterSidebar.tsx
│           │   ├── InternshipCard.tsx
│           │   ├── InternshipDrawer.tsx
│           │   └── SkillMatchBadge.tsx
│           └── lib/
│               ├── prisma.ts
│               └── matcher.ts
└── services/
    └── scraper/                  # Python 3.13 + FastAPI + HTTPX + BS4 + google-genai
        ├── requirements.txt
        ├── main.py
        ├── models.py
        ├── parser.py
        ├── deduplicator.py
        └── scrapers/
            ├── base.py
            ├── internshala.py
            ├── indeed.py
            ├── naukri.py
            └── public_api.py
```

---

## Quick Start (Windows PowerShell)

### Prerequisites
- **Node.js 20+** and **npm**
- **Python 3.13+**
- **Docker Desktop** (optional — only needed for PostgreSQL; SQLite works without Docker)

---

### Option A: Setup with PostgreSQL (Recommended)

From the repository root (`Internship_finder`):

```powershell
# 1. Start PostgreSQL container
docker compose up -d

# 2. Install frontend dependencies & configure env
cd apps\web
npm install
Copy-Item .env.example .env

# 3. Generate Prisma client, push/migrate schema, and seed 25 internships
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

---

### Option B: Setup with SQLite Fallback (No Docker Required)

From the repository root (`Internship_finder`):

```powershell
cd apps\web
npm install
Copy-Item .env.example .env

# Switch Prisma schema to SQLite
npm run db:use:sqlite
```

Open `apps\web\.env` and update the two database lines to:

```env
DATABASE_PROVIDER="sqlite"
DATABASE_URL="file:./dev.db"
```

Then push the schema and seed the 25 internships:

```powershell
npx prisma generate
npx prisma db push
npm run db:seed
```

*(To switch back to PostgreSQL later, run `npm run db:use:postgres` and restore the Postgres lines in `.env`.)*

---

### Start the Python FastAPI Scraper Service (Terminal 1)

```powershell
cd services\scraper
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env

# Optional: add GEMINI_API_KEY in services\scraper\.env for AI extraction.
# Leave blank to use the built-in regex/keyword fallback parser.

uvicorn main:app --reload --port 8000
```

Verify the scraper is healthy:
```powershell
Invoke-RestMethod http://localhost:8000/health
```

*(Interactive Swagger docs are available at `http://localhost:8000/docs`.)*

---

### Start the Next.js Web App (Terminal 2)

```powershell
cd apps\web
npm run dev
```

Open **http://localhost:3000** in your browser.

---

## Testing Live Sync & Resume Matching
1. Visit **http://localhost:3000/resume**, click **Load Sample Resume** (or paste your own), and click **Save Resume**.
2. Return to the main feed (**http://localhost:3000**) to see match % badges and green/red skill-gap highlights in the detail drawer.
3. Click **Sync Live Listings** to trigger `POST /api/sync` → `POST http://localhost:8000/scrape`. Public APIs (Remotive / Arbeitnow) return live remote tech roles, while anti-bot blocks on Internshala/Indeed/Naukri degrade gracefully without crashing the sync.
4. Track your applications on **http://localhost:3000/tracker** (Board or Table view).

---

## API Reference

### Next.js (`http://localhost:3000`)
- `GET /api/internships?q=&domain=&mode=&source=&minStipend=&duration=&onlyNew=&sort=`
- `GET /api/internships/:id`
- `POST /api/internships/:id/tailor` (generates tailored resume bullets + 3-sentence cover note)
- `GET /api/analytics` (summary counts, top 10 skills, domain counts, and skill gap data)
- `GET / POST / DELETE /api/tracker`
- `GET / PUT /api/resume`
- `POST /api/resume/upload` (multipart PDF upload → FastAPI PyMuPDF → saves to `UserProfile`)
- `POST /api/sync` (manual sync + logs to `SyncLog`)
- `GET /api/sync/status` (latest sync + recent `SyncLog` history)
- `POST /api/sync/ingest` (webhook called by FastAPI's 12-hour APScheduler job)

### FastAPI Scraper (`http://localhost:8000`)
- `GET /health`
- `GET /sync/status` (inspect APScheduler next run time & history; pass `?trigger=true` to test immediately)
- `POST /sync/status` (manual **Test Scheduler** trigger — runs the scheduled sync job now)
- `POST /scrape` — body: `{ "domains": [...], "sources": ["internshala", "indeed", "naukri", "public_api"], "limit_per_source": 10 }`
- `POST /parse` — body: `{ "rawDescription": "...", "title": "...", "company": "..." }`
- `POST /resume/parse-pdf` (multipart PDF file → extracts text & skills with PyMuPDF)
- `POST /tailor` (Gemini AI or template fallback → 3 resume bullets + 3-sentence cover note)

Test the 12-hour background scheduler immediately (PowerShell):
```powershell
# Inspect scheduler status & next run time
Invoke-RestMethod http://localhost:8000/sync/status

# Manually trigger the scheduled job right now
Invoke-RestMethod -Method Post -Uri http://localhost:8000/sync/status
```

---

## Testing & QA

### Python Unit Tests (`services/scraper`)
```powershell
cd services\scraper
pip install -r requirements.txt
pytest -v
```
Covers `deduplicator.py` (SHA-256 parity with `seed.ts`), `parser.py` (regex fallback, stipend parsing, mocked Gemini JSON extraction, fallback on error, and tailoring), and `models.py` Pydantic v2 schema validation.

### Frontend Unit Tests (`apps/web`)
```powershell
cd apps\web
npm run test:unit
```
Tests `src/lib/matcher.ts` (skill normalization, alias extraction, weighted 80/20 match % scoring, and missing-skill extraction).

### Playwright E2E Smoke Test (`apps/web`)
Make sure the database is seeded and Next.js is running on `http://localhost:3000`, then:
```powershell
cd apps\web
npx playwright install chromium
npm run test:e2e
```
Verifies: (1) homepage loads seeded internships, (2) clicking `AI/ML` filters the list, (3) opening `InternshipDrawer` shows the `Apply on ...` link and `Resume Checklist`, and (4) bookmarking adds the internship to `/tracker`.

---

## Troubleshooting
- **PowerShell script execution policy error on venv activation:**
  Run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` and retry `.\.venv\Scripts\Activate.ps1`.
- **"Scraper service unreachable at http://localhost:8000":**
  Ensure Terminal 1 is running `uvicorn main:app --reload --port 8000` inside `services\scraper`.
- **Database connection refused on PostgreSQL:**
  Ensure Docker Desktop is running (`docker compose up -d`), or switch to the SQLite fallback with `npm run db:use:sqlite`.
