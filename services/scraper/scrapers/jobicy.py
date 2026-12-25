from __future__ import annotations

import logging
import re
from typing import List

import httpx
from bs4 import BeautifulSoup

from models import RawListing
from parser import detect_domain
from .base import BaseScraper
from .public_api import _is_tech_role

logger = logging.getLogger("scraper.jobicy")


def _strip_html(html: str) -> str:
    soup = BeautifulSoup(html or "", "html.parser")
    return re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()


class JobicyScraper(BaseScraper):
    """Live Jobicy public JSON API adapter returning exact direct jobicy.com/jobs/... URLs."""

    source_name = "Jobicy"
    source_slug = "jobicy"
    API_URL = "https://jobicy.com/api/v2/remote-jobs"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        allowed_domains = set(domains) if domains else None

        tags = ["python", "dev", "data-science", "engineering"]
        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            headers={"User-Agent": self.DEFAULT_HEADERS["User-Agent"]},
        ) as client:
            for tag in tags:
                if len(listings) >= limit:
                    break
                try:
                    resp = await client.get(
                        self.API_URL,
                        params={"count": 25, "tag": tag},
                    )
                    resp.raise_for_status()
                    jobs = resp.json().get("jobs", []) or []
                except Exception as exc:
                    logger.warning("Jobicy fetch failed for tag '%s': %s", tag, exc)
                    continue

                jobs.sort(
                    key=lambda j: 0
                    if any(
                        kw in str(j.get("jobTitle", "")).lower()
                        for kw in ("intern", "junior", "graduate", "trainee", "entry")
                    )
                    else 1
                )

                for job in jobs:
                    title = str(job.get("jobTitle") or "").strip()
                    company = str(job.get("companyName") or "").strip()
                    url = str(job.get("url") or "").strip()
                    if not (title and company and url) or url in seen_urls:
                        continue
                    if not _is_tech_role(title):
                        continue

                    raw_desc = _strip_html(
                        str(job.get("jobDescription") or job.get("jobExcerpt") or "")
                    )
                    domain = detect_domain(f"{title} {raw_desc}")
                    if allowed_domains and domain not in allowed_domains:
                        continue

                    seen_urls.add(url)
                    geo = str(job.get("jobGeo") or "Remote").strip()
                    sal_min = job.get("annualSalaryMin")
                    sal_max = job.get("annualSalaryMax")
                    currency = str(job.get("salaryCurrency") or "USD").strip()
                    if sal_min and sal_max:
                        stipend_text = f"{currency} {sal_min}-{sal_max}/yr"
                    elif sal_min:
                        stipend_text = f"{currency} {sal_min}/yr"
                    else:
                        stipend_text = "See listing"

                    pub = str(job.get("pubDate") or "").strip()
                    listings.append(
                        RawListing(
                            title=title,
                            company=company,
                            source=self.source_name,
                            apply_url=url,
                            location=f"Remote ({geo})" if geo and "remote" not in geo.lower() else (geo or "Remote"),
                            mode="Remote",
                            stipend_min=0,
                            stipend_max=0,
                            stipend_text=stipend_text[:48],
                            duration="3-6 Months",
                            domain_hint=domain,
                            posted_date=pub if pub else RawListing.model_fields["posted_date"].default_factory(),
                            raw_description=raw_desc[:3500],
                        )
                    )
                    if len(listings) >= limit:
                        break

        return listings[:limit]
