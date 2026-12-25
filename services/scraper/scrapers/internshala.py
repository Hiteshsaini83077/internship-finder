from __future__ import annotations

import logging
import re
from datetime import datetime, timedelta, timezone
from typing import Dict, List
from urllib.parse import urljoin

import httpx
from bs4 import BeautifulSoup

from models import RawListing
from parser import parse_stipend_inr
from .base import BaseScraper

logger = logging.getLogger("scraper.internshala")

DOMAIN_PATHS: Dict[str, str] = {
    "Web Development": "/internships/web-development-internship/",
    "Python Developer": "/internships/python-django-internship/",
    "Full Stack": "/internships/full-stack-development-internship/",
    "AI/ML": "/internships/machine-learning-internship/",
    "Data Science": "/internships/data-science-internship/",
    "Cybersecurity": "/internships/cyber-security-internship/",
    "Backend": "/internships/backend-development-internship/",
}


def _parse_relative_posted(text: str) -> str:
    now = datetime.now(timezone.utc)
    t = (text or "").strip().lower()
    if any(k in t for k in ("today", "just now", "few hours", "hour ago", "hours ago")):
        return (now - timedelta(hours=3)).isoformat().replace("+00:00", "Z")
    m = re.search(r"(\d+)\s*(day|week|month)", t)
    if m:
        qty = int(m.group(1))
        unit = m.group(2)
        days = qty if unit == "day" else qty * 7 if unit == "week" else qty * 30
        return (now - timedelta(days=days)).isoformat().replace("+00:00", "Z")
    return (now - timedelta(days=2)).isoformat().replace("+00:00", "Z")


class InternshalaScraper(BaseScraper):
    """Live Internshala HTML adapter extracting exact /internship/detail/... posting URLs."""

    source_name = "Internshala"
    source_slug = "internshala"
    BASE_URL = "https://internshala.com"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        target_domains = domains or list(DOMAIN_PATHS.keys())
        per_domain = max(2, (limit + len(target_domains) - 1) // len(target_domains))

        async with httpx.AsyncClient(
            timeout=10.0,
            follow_redirects=True,
            headers=self.DEFAULT_HEADERS,
        ) as client:
            for domain in target_domains:
                if len(listings) >= limit:
                    break
                path = DOMAIN_PATHS.get(domain, "/internships/computer-science-internship/")
                url = urljoin(self.BASE_URL, path)
                try:
                    resp = await client.get(url)
                    if resp.status_code in (403, 429):
                        logger.warning(
                            "Internshala returned %s for %s; stopping early to stay polite.",
                            resp.status_code,
                            url,
                        )
                        break
                    resp.raise_for_status()
                except Exception as exc:
                    logger.warning("Internshala request failed for %s: %s", domain, exc)
                    continue

                soup = BeautifulSoup(resp.text, "html.parser")
                cards = soup.select(".individual_internship")
                count = 0
                for card in cards:
                    if count >= per_domain or len(listings) >= limit:
                        break
                    title_el = card.select_one(
                        "h2.job-internship-name a.job-title-href, "
                        "h3.job-internship-name a, "
                        "a.job-title-href, "
                        ".profile a"
                    )
                    company_el = card.select_one("p.company-name, .company-name, .company_name a")
                    if not title_el or not company_el:
                        continue

                    href = str(title_el.get("href") or card.get("data-href") or "").strip()
                    # Only accept exact individual internship detail pages
                    if "/internship/detail/" not in href:
                        continue
                    apply_url = urljoin(self.BASE_URL, href.split("?")[0])
                    if apply_url in seen_urls:
                        continue
                    seen_urls.add(apply_url)

                    raw_title = title_el.get_text(" ", strip=True)
                    title = (
                        raw_title
                        if "intern" in raw_title.lower()
                        else f"{raw_title} Intern"
                    )
                    company = company_el.get_text(" ", strip=True)

                    loc_el = card.select_one(".row-1-item.locations, .locations span, #location_names a")
                    location = re.sub(
                        r"\s+", " ", loc_el.get_text(" ", strip=True)
                    ).strip() if loc_el else "India"
                    lower_loc = location.lower()
                    if "work from home" in lower_loc or "remote" in lower_loc:
                        mode = "Remote"
                    elif "hybrid" in lower_loc:
                        mode = "Hybrid"
                    else:
                        mode = "Onsite"

                    stipend_el = card.select_one(".stipend")
                    stipend_raw = (
                        re.sub(r"\s+", " ", stipend_el.get_text(" ", strip=True)).strip()
                        if stipend_el
                        else "Check listing"
                    )
                    stipend_min, stipend_max, stipend_text = parse_stipend_inr(stipend_raw)

                    duration = "3 Months"
                    for item_el in card.select(".detail-row-1 .row-1-item span, .item_body"):
                        txt = item_el.get_text(" ", strip=True)
                        if re.search(r"\b\d+\s*(month|week)s?\b", txt, flags=re.IGNORECASE):
                            duration = txt
                            break

                    skills = [
                        s.get_text(" ", strip=True)
                        for s in card.select(".job_skills .job_skill")
                        if s.get_text(" ", strip=True)
                    ]
                    about_el = card.select_one(".about_job .text")
                    about_text = (
                        re.sub(r"\s+", " ", about_el.get_text(" ", strip=True)).strip()
                        if about_el
                        else ""
                    )
                    raw_desc_parts = [f"{title} at {company} ({location})."]
                    if about_text:
                        raw_desc_parts.append(about_text)
                    if skills:
                        raw_desc_parts.append(f"Skills required: {', '.join(skills)}.")
                    raw_desc = " ".join(raw_desc_parts)

                    posted_el = card.select_one(
                        ".color-labels .status-success span, "
                        ".color-labels .status-info span, "
                        ".color-labels .status-inactive span"
                    )
                    posted_date = _parse_relative_posted(
                        posted_el.get_text(" ", strip=True) if posted_el else ""
                    )

                    listings.append(
                        RawListing(
                            title=title,
                            company=company,
                            source=self.source_name,
                            apply_url=apply_url,
                            location=location,
                            mode=mode,
                            stipend_min=stipend_min,
                            stipend_max=stipend_max,
                            stipend_text=stipend_text,
                            duration=duration,
                            domain_hint=domain,
                            posted_date=posted_date,
                            raw_description=raw_desc[:3000],
                        )
                    )
                    count += 1

        if not listings:
            logger.info("Internshala yielded 0 live items (may be blocked or layout changed).")
        return listings[:limit]
