from __future__ import annotations

import asyncio
import logging
import os
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Deque, Dict, List, Optional, Tuple

import httpx
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.interval import IntervalTrigger
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from deduplicator import compute_dedupe_hash, deduplicate_items
from models import (
    VALID_DOMAINS,
    InternshipItem,
    ParseRequest,
    ParseResponse,
    PdfResumeResponse,
    RawListing,
    ScrapeRequest,
    ScrapeResponse,
    TailorRequest,
    TailorResponse,
)
from parser import (
    extract_skills_from_text,
    is_gemini_enabled,
    parse_job_description,
    tailor_resume_for_internship,
)
from scrapers import (
    BaseScraper,
    HimalayasScraper,
    IndeedScraper,
    InternshalaScraper,
    JobicyScraper,
    NaukriScraper,
    PublicApiScraper,
    UnstopScraper,
    WeWorkRemotelyScraper,
)

load_dotenv()
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("scraper.main")

SYNC_INTERVAL_HOURS = max(1, int(os.getenv("SYNC_INTERVAL_HOURS", "12") or "12"))
NEXT_APP_URL = os.getenv("NEXT_APP_URL", "http://localhost:3000").rstrip("/")
SYNC_WEBHOOK_SECRET = os.getenv("SYNC_WEBHOOK_SECRET", "").strip()
SCHEDULER_JOB_ID = "internship_finder_scheduled_sync"

SCRAPER_REGISTRY: Dict[str, BaseScraper] = {
    "internshala": InternshalaScraper(),
    "unstop": UnstopScraper(),
    "indeed": IndeedScraper(),
    "naukri": NaukriScraper(),
    "weworkremotely": WeWorkRemotelyScraper(),
    "jobicy": JobicyScraper(),
    "himalayas": HimalayasScraper(),
    "public_api": PublicApiScraper(),
}

scheduler = AsyncIOScheduler(timezone=timezone.utc)
sync_history: Deque[Dict[str, Any]] = deque(maxlen=20)
_total_scheduled_runs = 0
_sync_lock = asyncio.Lock()


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


async def _run_source(
    slug: str,
    scraper: BaseScraper,
    domains: List[str],
    limit: int,
) -> Tuple[str, List[RawListing], str, str]:
    """Run a single source scraper safely without letting failures crash /scrape."""
    try:
        raw_listings = await asyncio.wait_for(
            scraper.fetch(domains=domains, limit=limit),
            timeout=25.0,
        )
        summary = f"ok ({len(raw_listings)} items)"
        warning = ""
        if len(raw_listings) == 0 and slug in ("internshala", "indeed", "naukri"):
            warning = (
                f"{scraper.source_name} returned 0 items "
                "(likely anti-bot or JS rendering gate)."
            )
        return slug, raw_listings, summary, warning
    except asyncio.TimeoutError:
        logger.warning("Scraper '%s' timed out after 25s", slug)
        return (
            slug,
            [],
            "timeout (25s)",
            f"{scraper.source_name} timed out; skipped gracefully.",
        )
    except Exception as exc:
        logger.exception("Scraper '%s' failed unexpectedly", slug)
        return (
            slug,
            [],
            f"error: {exc}",
            f"{scraper.source_name} failed gracefully: {exc}",
        )


async def run_scrape_pipeline(
    domains: List[str],
    sources: List[str],
    limit_per_source: int,
) -> ScrapeResponse:
    items: List[InternshipItem] = []
    sources_summary: Dict[str, str] = {}
    warnings: List[str] = []

    requested_sources = [s.strip().lower() for s in sources if s.strip()]
    if not requested_sources:
        requested_sources = list(SCRAPER_REGISTRY.keys())

    tasks = []
    for slug in requested_sources:
        scraper = SCRAPER_REGISTRY.get(slug)
        if not scraper:
            warnings.append(f"Unknown source skipped: {slug}")
            sources_summary[slug] = "skipped (unknown)"
            continue
        tasks.append(
            _run_source(
                slug=slug,
                scraper=scraper,
                domains=domains,
                limit=limit_per_source,
            )
        )

    results = await asyncio.gather(*tasks) if tasks else []

    for slug, raw_listings, summary_msg, warning_msg in results:
        sources_summary[slug] = summary_msg
        if warning_msg:
            warnings.append(warning_msg)

        for raw in raw_listings:
            parsed = parse_job_description(
                raw_description=raw.raw_description,
                title=raw.title,
                company=raw.company,
                domain_hint=raw.domain_hint,
            )
            dedupe_hash = compute_dedupe_hash(raw.company, raw.title, raw.location)
            items.append(
                InternshipItem(
                    dedupeHash=dedupe_hash,
                    title=raw.title,
                    company=raw.company,
                    source=raw.source,
                    applyUrl=raw.apply_url,
                    location=raw.location,
                    mode=raw.mode,
                    stipendMin=raw.stipend_min,
                    stipendMax=raw.stipend_max,
                    stipendText=raw.stipend_text,
                    duration=raw.duration,
                    domain=str(parsed["domain"]),
                    postedDate=raw.posted_date,
                    rawDescription=raw.raw_description,
                    summary=str(parsed["summary"]),
                    mustHaveSkills=list(parsed["mustHaveSkills"]),
                    niceToHaveSkills=list(parsed["niceToHaveSkills"]),
                    resumeChecklist=list(parsed["resumeChecklist"]),
                )
            )

    deduped = deduplicate_items(items, lambda x: x.dedupeHash)

    return ScrapeResponse(
        synced_count=len(deduped),
        items=deduped,
        sources_summary=sources_summary,
        warnings=warnings,
    )


async def run_scheduled_sync(trigger: str = "scheduled") -> Dict[str, Any]:
    """
    Background sync executed every SYNC_INTERVAL_HOURS (default 12h) or on manual
    /sync/status test trigger. Logs timestamp, counts, and any source errors, and
    forwards results to Next.js /api/sync/ingest to update Prisma & SyncLog.
    """
    global _total_scheduled_runs

    async with _sync_lock:
        started_at = _utc_now_iso()
        logger.info("Starting %s internship sync at %s...", trigger, started_at)

        scrape_res = await run_scrape_pipeline(
            domains=list(VALID_DOMAINS),
            sources=list(SCRAPER_REGISTRY.keys()),
            limit_per_source=8,
        )

        items_added = 0
        items_updated = 0
        webhook_status = "skipped"
        warnings = list(scrape_res.warnings)

        # Persist results to Next.js Prisma DB via webhook when reachable
        ingest_url = f"{NEXT_APP_URL}/api/sync/ingest"
        headers: Dict[str, str] = {"Content-Type": "application/json"}
        if SYNC_WEBHOOK_SECRET:
            headers["x-sync-secret"] = SYNC_WEBHOOK_SECRET

        payload = {
            "trigger": "scheduled",
            "synced_count": scrape_res.synced_count,
            "items": [item.model_dump() for item in scrape_res.items],
            "warnings": warnings,
            "status": "partial" if warnings else "success",
        }

        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(ingest_url, json=payload, headers=headers)
                if resp.status_code < 400:
                    data = resp.json()
                    items_added = int(data.get("created_count", 0))
                    items_updated = int(data.get("updated_count", 0))
                    webhook_status = "ok"
                else:
                    msg = f"Next.js ingest returned HTTP {resp.status_code}"
                    webhook_status = msg
                    warnings.append(msg)
        except Exception as exc:
            msg = f"Next.js ingest unreachable ({ingest_url}): {exc}"
            webhook_status = "unreachable"
            warnings.append(msg)
            logger.warning("%s", msg)

        finished_at = _utc_now_iso()
        run_status = "partial" if warnings else "success"
        record: Dict[str, Any] = {
            "trigger": trigger,
            "startedAt": started_at,
            "finishedAt": finished_at,
            "itemsFound": scrape_res.synced_count,
            "itemsAdded": items_added,
            "itemsUpdated": items_updated,
            "webhookStatus": webhook_status,
            "status": run_status,
            "sourcesSummary": scrape_res.sources_summary,
            "warnings": warnings,
        }

        sync_history.appendleft(record)
        _total_scheduled_runs += 1

        logger.info(
            "Finished %s sync at %s | found=%d added=%d updated=%d status=%s warnings=%d",
            trigger,
            finished_at,
            scrape_res.synced_count,
            items_added,
            items_updated,
            run_status,
            len(warnings),
        )
        return record


def _build_scheduler_status(extra: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    job = scheduler.get_job(SCHEDULER_JOB_ID)
    next_run = (
        job.next_run_time.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
        if job and job.next_run_time
        else None
    )
    payload: Dict[str, Any] = {
        "scheduler_running": scheduler.running,
        "interval_hours": SYNC_INTERVAL_HOURS,
        "next_run_time": next_run,
        "ingest_url": f"{NEXT_APP_URL}/api/sync/ingest",
        "total_runs": _total_scheduled_runs,
        "last_run": sync_history[0] if sync_history else None,
        "recent_runs": list(sync_history),
    }
    if extra:
        payload.update(extra)
    return payload


@asynccontextmanager
async def lifespan(_app: FastAPI):
    scheduler.add_job(
        run_scheduled_sync,
        trigger=IntervalTrigger(hours=SYNC_INTERVAL_HOURS),
        id=SCHEDULER_JOB_ID,
        name="12-hour automated internship sync",
        replace_existing=True,
        coalesce=True,
        max_instances=1,
        kwargs={"trigger": "scheduled"},
    )
    scheduler.start()
    logger.info(
        "APScheduler started: automated sync every %d hours.", SYNC_INTERVAL_HOURS
    )
    try:
        yield
    finally:
        if scheduler.running:
            scheduler.shutdown(wait=False)
            logger.info("APScheduler shut down cleanly.")


app = FastAPI(
    title="Internship Finder Scraper API",
    version="1.1.0",
    description="Aggregates B.Tech tech internships and extracts structured resume requirements.",
    lifespan=lifespan,
)

allowed_origins_env = os.getenv(
    "ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
)
allowed_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "gemini_enabled": is_gemini_enabled(),
        "scheduler_running": scheduler.running,
        "sync_interval_hours": SYNC_INTERVAL_HOURS,
        "version": "1.1.0",
        "sources": list(SCRAPER_REGISTRY.keys()),
    }


@app.get("/sync/status")
async def get_sync_status(
    trigger: bool = Query(
        default=False,
        description="Set true to manually run the scheduled sync job right now for testing.",
    )
):
    """Inspect APScheduler status & history, or pass ?trigger=true to test immediately."""
    if trigger:
        run = await run_scheduled_sync(trigger="manual_test")
        return _build_scheduler_status({"triggered": True, "run": run})
    return _build_scheduler_status({"triggered": False})


@app.post("/sync/status")
async def trigger_sync_status():
    """Manual 'Test Scheduler' endpoint — triggers the scheduled sync job immediately."""
    run = await run_scheduled_sync(trigger="manual_test")
    return _build_scheduler_status({"triggered": True, "run": run})


@app.post("/parse", response_model=ParseResponse)
async def parse_endpoint(payload: ParseRequest):
    result = parse_job_description(
        raw_description=payload.rawDescription,
        title=payload.title,
        company=payload.company,
        domain_hint=payload.domainHint,
    )
    return ParseResponse(**result)


MAX_PDF_BYTES = 5 * 1024 * 1024  # 5 MB limit


@app.post("/resume/parse-pdf", response_model=PdfResumeResponse)
async def parse_resume_pdf(file: UploadFile = File(...)):
    """Extract clean plain text and technical skills from an uploaded PDF resume using PyMuPDF."""
    filename = file.filename or "resume.pdf"
    content_type = (file.content_type or "").lower()
    if not filename.lower().endswith(".pdf") and content_type != "application/pdf":
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Uploaded PDF file is empty.")
    if len(data) > MAX_PDF_BYTES:
        raise HTTPException(status_code=413, detail="PDF file exceeds 5 MB limit.")

    pages_text: List[str] = []
    page_count = 0

    try:
        import fitz  # Optional PyMuPDF accelerator when prebuilt wheels are available

        doc = fitz.open(stream=data, filetype="pdf")
        page_count = doc.page_count
        for page in doc:
            extracted = page.get_text("text")
            if extracted and extracted.strip():
                pages_text.append(extracted.strip())
        doc.close()
    except ImportError:
        try:
            from io import BytesIO
            from pypdf import PdfReader

            reader = PdfReader(BytesIO(data))
            if reader.is_encrypted:
                raise HTTPException(
                    status_code=422,
                    detail="This PDF is password-protected. Please upload an unlocked PDF.",
                )
            page_count = len(reader.pages)
            for page in reader.pages:
                extracted = page.extract_text() or ""
                if extracted.strip():
                    pages_text.append(extracted.strip())
        except HTTPException:
            raise
        except Exception as exc:
            logger.warning("Failed to parse PDF '%s' with pypdf: %s", filename, exc)
            raise HTTPException(
                status_code=422,
                detail="Could not read text from this PDF. Make sure it is not encrypted or a scanned image.",
            )
    except Exception as exc:
        logger.warning("Failed to parse PDF '%s' with PyMuPDF: %s", filename, exc)
        raise HTTPException(
            status_code=422,
            detail="Could not read text from this PDF. Make sure it is not encrypted or a scanned image.",
        )

    full_text = "\n\n".join(pages_text).strip()
    if not full_text:
        raise HTTPException(
            status_code=422,
            detail="No selectable text found in this PDF. Try a text-based PDF or paste your resume manually.",
        )

    skills = extract_skills_from_text(full_text)
    return PdfResumeResponse(
        filename=filename,
        pageCount=page_count,
        resumeText=full_text[:40000],
        skills=skills,
    )


@app.post("/tailor", response_model=TailorResponse)
async def tailor_endpoint(payload: TailorRequest):
    """Generate 2-3 tailored resume bullet points and a 3-sentence cover note for an internship."""
    result = tailor_resume_for_internship(
        title=payload.title,
        company=payload.company,
        domain=payload.domain,
        summary=payload.summary,
        raw_description=payload.rawDescription,
        must_have_skills=payload.mustHaveSkills,
        nice_to_have_skills=payload.niceToHaveSkills,
        resume_text=payload.resumeText,
        user_skills=payload.userSkills,
    )
    return TailorResponse(**result)


@app.post("/scrape", response_model=ScrapeResponse)
async def scrape_endpoint(payload: ScrapeRequest):
    return await run_scrape_pipeline(
        domains=payload.domains,
        sources=payload.sources,
        limit_per_source=payload.limit_per_source,
    )
