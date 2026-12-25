# AGENTS.md — Internship Finder

## Overview
Full-stack personal web application aggregating tech internships from Internshala, Indeed, Naukri, and public job APIs (Remotive / Arbeitnow) for B.Tech students in India.

## Repository Layout
- `apps/web/` — Next.js 14 (App Router), TypeScript, Tailwind CSS, shadcn/ui, Prisma ORM
- `services/scraper/` — Python 3.13, FastAPI, Uvicorn, Pydantic v2, HTTPX, BeautifulSoup4, `google-genai`
- `docker-compose.yml` — Local PostgreSQL 16 service

## Key Architecture Contracts
1. **Domains (exact enum strings):**
   - `Web Development`
   - `Python Developer`
   - `Full Stack`
   - `AI/ML`
   - `Data Science`
   - `Cybersecurity`
   - `Backend`
2. **Sources (exact enum strings):**
   - `Internshala` | `Unstop` | `Indeed` | `Naukri` | `WeWorkRemotely` | `Jobicy` | `Himalayas` | `PublicAPI`
3. **Work Modes:**
   - `Remote` | `Hybrid` | `Onsite`
4. **Tracker Statuses:**
   - `Saved` | `Applied` | `Interviewing` | `Rejected`
5. **Deduplication:**
   - `dedupeHash` = lowercase SHA-256 hex digest of `normalize(company) + "|" + normalize(title) + "|" + normalize(location)` (trimmed, lowercased, collapsed whitespace, stripped punctuation).
   - Both TypeScript (`apps/web/prisma/seed.ts`) and Python (`services/scraper/deduplicator.py`) follow this exact rule.
6. **Database Dual-Mode (PostgreSQL default, SQLite fallback):**
   - `apps/web/prisma/schema.prisma` is the canonical PostgreSQL schema with native `String[]` columns.
   - `apps/web/prisma/schema.sqlite.prisma` stores array fields as JSON strings.
   - Run `npm run db:use:sqlite` or `npm run db:use:postgres` inside `apps/web/` to swap schemas.
   - Always read/write list fields through `toStringArray` / `fromStringArray` helpers in `apps/web/src/lib/prisma.ts`.
7. **FastAPI <-> Next.js Contract:**
   - `GET /health` -> `{ status: "ok", gemini_enabled: bool, version: string }`
   - `POST /scrape` -> accepts `{ domains, sources, limit_per_source }`, returns `{ synced_count, items: [...] }`
   - `POST /parse` -> accepts `{ rawDescription, title?, company? }`, returns structured `{ summary, mustHaveSkills, niceToHaveSkills, resumeChecklist, domain? }`
   - Next.js `POST /api/sync` forwards to `SCRAPER_API_URL/scrape` (default `http://localhost:8000/scrape`) and upserts items by `dedupeHash`.

## Coding Conventions
- Never crash `/scrape` when an external job board returns 403/429/timeout or changes HTML; log and return partial results from remaining sources.
- Never require `GEMINI_API_KEY`; always fall back cleanly to the deterministic regex/keyword parser in `services/scraper/parser.py`.
- All external apply links must use `target="_blank" rel="noopener noreferrer"`.
- Validate all API inputs with Zod (Next.js) and Pydantic (FastAPI).
