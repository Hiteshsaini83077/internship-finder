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
from .public_api import _is_tech_role

logger = logging.getLogger("scraper.himalayas")


def _strip_html(html: str) -> str:
    soup = BeautifulSoup(html or "", "html.parser")
    return re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()


def _parse_epoch(value: object) -> str:
    if isinstance(value, (int, float)):
        try:
            return (
                datetime.fromtimestamp(value, tz=timezone.utc)
                .isoformat()
                .replace("+00:00", "Z")
            )
        except Exception:
            pass
    return RawListing.model_fields["posted_date"].default_factory()


class HimalayasScraper(BaseScraper):
    """Live Himalayas public JSON API adapter returning exact direct job application URLs."""

    source_name = "Himalayas"
    source_slug = "himalayas"
    API_URL = "https://himalayas.app/jobs/api"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        allowed_domains = set(domains) if domains else None

        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            headers={"User-Agent": self.DEFAULT_HEADERS["User-Agent"]},
        ) as client:
            for offset in (0, 20, 40):
                if len(listings) >= limit:
                    break
                try:
                    resp = await client.get(
                        self.API_URL,
                        params={"limit": 20, "offset": offset},
                    )
                    if resp.status_code in (403, 429):
                        logger.warning("Himalayas returned %s; stopping early.", resp.status_code)
                        break
                    resp.raise_for_status()
                    jobs = resp.json().get("jobs", []) or []
                    if not jobs:
                        break
                except Exception as exc:
                    logger.warning("Himalayas fetch failed (offset=%d): %s", offset, exc)
                    break

                for job in jobs:
                    if len(listings) >= limit:
                        break
                    title = str(job.get("title") or "").strip()
                    company = str(job.get("companyName") or "").strip()
                    raw_url = str(job.get("applicationLink") or job.get("guid") or "").strip()
                    url = raw_url.split("?")[0] if "himalayas.app" in raw_url else raw_url
                    if not (title and company and url) or url in seen_urls:
                        continue
                    if not _is_tech_role(title):
                        continue

                    raw_desc = _strip_html(
                        str(job.get("description") or job.get("excerpt") or "")
                    )
                    cats = " ".join(str(c) for c in (job.get("categories") or []))
                    domain = detect_domain(f"{title} {cats} {raw_desc}")
                    if allowed_domains and domain not in allowed_domains:
                        continue

                    seen_urls.add(url)
                    locs = job.get("locationRestrictions") or []
                    location = (
                        f"Remote ({', '.join(str(l) for l in locs[:2])})"
                        if locs
                        else "Remote (Worldwide)"
                    )

                    lo = job.get("minSalary")
                    hi = job.get("maxSalary")
                    curr = str(job.get("currency") or "USD").strip()
                    if lo and hi:
                        stipend_text = f"{curr} {lo}-{hi}/yr"
                    elif lo:
                        stipend_text = f"{curr} {lo}/yr"
                    else:
                        stipend_text = "See listing"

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
                            stipend_text=stipend_text[:48],
                            duration="3-6 Months",
                            domain_hint=domain,
                            posted_date=_parse_epoch(job.get("pubDate")),
                            raw_description=raw_desc[:3500],
                        )
                    )

        return listings[:limit]
