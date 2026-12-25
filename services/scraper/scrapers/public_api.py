from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import List

import httpx
from bs4 import BeautifulSoup

from models import RawListing
from parser import detect_domain
from .base import BaseScraper

logger = logging.getLogger("scraper.public_api")

TECH_TITLE_KEYWORDS = (
    "developer",
    "engineer",
    "software",
    "frontend",
    "front-end",
    "backend",
    "back-end",
    "full stack",
    "full-stack",
    "fullstack",
    "python",
    "react",
    "next.js",
    "node",
    "java",
    "golang",
    "data scientist",
    "data analyst",
    "data science",
    "data engineering",
    "machine learning",
    "ai ",
    "ai/",
    "ml ",
    "llm",
    "security",
    "cyber",
    "devops",
    "cloud",
    "unity",
    "wordpress",
    "qa ",
    "sde",
)

NON_TECH_EXCLUSIONS = (
    "customer success",
    "founders associate",
    "growth associate",
    "supply chain",
    "editorial",
    "office assistant",
    "marketing",
    "sales ",
    "recruiter",
    "hr ",
    "accountant",
    "payments operations",
)

ALLOWED_REMOTIVE_CATEGORIES = {
    "software-dev",
    "software-development",
    "data",
    "devops-sysadmin",
    "qa",
}


def _is_tech_role(title: str, category: str = "") -> bool:
    t = f" {(title or '').lower()} "
    if any(ex in t for ex in NON_TECH_EXCLUSIONS):
        return False
    cat = (category or "").strip().lower()
    if cat in ALLOWED_REMOTIVE_CATEGORIES:
        return True
    return any(kw in t for kw in TECH_TITLE_KEYWORDS)


def _strip_html(html: str) -> str:
    soup = BeautifulSoup(html or "", "html.parser")
    text = soup.get_text(" ", strip=True)
    return re.sub(r"\s+", " ", text).strip()


def _infer_mode(location: str, remote_flag: bool = False) -> str:
    loc = (location or "").lower()
    if remote_flag or "remote" in loc or "anywhere" in loc or "worldwide" in loc:
        return "Remote"
    if "hybrid" in loc:
        return "Hybrid"
    return "Onsite"


def _parse_iso(value: object) -> str:
    if isinstance(value, (int, float)):
        try:
            return (
                datetime.fromtimestamp(value, tz=timezone.utc)
                .isoformat()
                .replace("+00:00", "Z")
            )
        except Exception:
            pass
    if isinstance(value, str) and value.strip():
        raw = value.strip()
        if re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$", raw):
            return f"{raw}Z"
        return raw
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


class PublicApiScraper(BaseScraper):
    """
    Live adapter querying free, public job APIs (Remotive and Arbeitnow).
    Filters strictly to tech/engineering/data/security roles with exact individual job URLs.
    """

    source_name = "PublicAPI"
    source_slug = "public_api"

    REMOTIVE_URL = "https://remotive.com/api/remote-jobs"
    ARBEITNOW_URL = "https://www.arbeitnow.com/api/job-board-api"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        allowed_domains = set(domains) if domains else None

        async with httpx.AsyncClient(
            timeout=15.0,
            follow_redirects=True,
            headers={"User-Agent": self.DEFAULT_HEADERS["User-Agent"]},
        ) as client:
            # 1) Remotive remote tech jobs
            try:
                resp = await client.get(
                    self.REMOTIVE_URL,
                    params={"limit": max(limit * 6, 50)},
                )
                resp.raise_for_status()
                jobs = resp.json().get("jobs", [])

                jobs.sort(
                    key=lambda j: 0
                    if any(
                        kw in (j.get("title", "")).lower()
                        for kw in ("intern", "junior", "trainee", "graduate", "entry")
                    )
                    else 1
                )

                for job in jobs:
                    title = str(job.get("title", "")).strip()
                    company = str(job.get("company_name", "")).strip()
                    url = str(job.get("url", "")).strip()
                    category = str(job.get("category", "")).strip()
                    if not (title and company and url) or url in seen_urls:
                        continue
                    if not _is_tech_role(title, category):
                        continue

                    raw_desc = _strip_html(str(job.get("description", "")))
                    domain = detect_domain(f"{title} {raw_desc}")
                    if allowed_domains and domain not in allowed_domains:
                        continue

                    seen_urls.add(url)
                    salary = str(job.get("salary", "")).strip() or "See listing"
                    location = str(job.get("candidate_required_location", "")).strip() or "Remote"

                    listings.append(
                        RawListing(
                            title=title,
                            company=company,
                            source=self.source_name,
                            apply_url=url,
                            location=location,
                            mode="Remote",
                            stipend_min=0,
                            stipend_max=0,
                            stipend_text=salary[:48],
                            duration="3-6 Months",
                            domain_hint=domain,
                            posted_date=_parse_iso(job.get("publication_date")),
                            raw_description=raw_desc[:3500],
                        )
                    )
                    if len(listings) >= limit:
                        return listings
            except Exception as exc:
                logger.warning("Remotive API fetch failed: %s", exc)

            # 2) Arbeitnow tech/intern supplement
            try:
                resp = await client.get(self.ARBEITNOW_URL)
                resp.raise_for_status()
                jobs = resp.json().get("data", [])

                jobs.sort(
                    key=lambda j: 0
                    if any(
                        kw in (j.get("title", "")).lower()
                        for kw in ("intern", "werkstudent", "junior", "trainee")
                    )
                    else 1
                )

                for job in jobs:
                    title = str(job.get("title", "")).strip()
                    company = str(job.get("company_name", "")).strip()
                    url = str(job.get("url", "")).strip()
                    if not (title and company and url) or url in seen_urls:
                        continue
                    if not _is_tech_role(title):
                        continue

                    raw_desc = _strip_html(str(job.get("description", "")))
                    tags = " ".join(str(t) for t in job.get("tags", []))
                    domain = detect_domain(f"{title} {tags} {raw_desc}")
                    if allowed_domains and domain not in allowed_domains:
                        continue

                    seen_urls.add(url)
                    location = str(job.get("location", "")).strip() or "Remote"
                    mode = _infer_mode(location, remote_flag=bool(job.get("remote")))

                    listings.append(
                        RawListing(
                            title=title,
                            company=company,
                            source=self.source_name,
                            apply_url=url,
                            location=location,
                            mode=mode,
                            stipend_min=0,
                            stipend_max=0,
                            stipend_text="See listing",
                            duration="3 Months",
                            domain_hint=domain,
                            posted_date=_parse_iso(job.get("created_at")),
                            raw_description=raw_desc[:3500],
                        )
                    )
                    if len(listings) >= limit:
                        break
            except Exception as exc:
                logger.warning("Arbeitnow API fetch failed: %s", exc)

        return listings[:limit]
