from __future__ import annotations

import logging
import re
from typing import List

import httpx
from bs4 import BeautifulSoup

from models import RawListing
from parser import parse_stipend_inr
from .base import BaseScraper

logger = logging.getLogger("scraper.naukri")


class NaukriScraper(BaseScraper):
    """
    Polite Naukri.com adapter.
    Note: Naukri renders listings heavily via client-side JS and bot checks,
    so this adapter parses static markup when available and returns cleanly
    with warnings instead of crashing the sync pipeline.
    """

    source_name = "Naukri"
    source_slug = "naukri"
    BASE_URL = "https://www.naukri.com"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        target_domains = domains or ["Web Development", "Python Developer"]
        per_domain = max(2, (limit + len(target_domains) - 1) // len(target_domains))

        headers = {
            **self.DEFAULT_HEADERS,
            "Referer": "https://www.naukri.com/",
        }

        async with httpx.AsyncClient(
            timeout=8.0,
            follow_redirects=True,
            headers=headers,
        ) as client:
            for domain in target_domains:
                if len(listings) >= limit:
                    break
                slug = re.sub(r"[^a-z0-9]+", "-", domain.lower()).strip("-")
                url = f"{self.BASE_URL}/{slug}-internship-jobs"
                try:
                    resp = await client.get(url)
                    if resp.status_code in (403, 429):
                        logger.warning(
                            "Naukri returned %s for %s; stopping early to stay polite.",
                            resp.status_code,
                            url,
                        )
                        break
                    resp.raise_for_status()
                except Exception as exc:
                    logger.warning("Naukri request failed for %s: %s", domain, exc)
                    continue

                soup = BeautifulSoup(resp.text, "html.parser")
                cards = soup.select("article.jobTuple, div.srp-jobtuple-wrapper")
                count = 0
                for card in cards:
                    if count >= per_domain or len(listings) >= limit:
                        break
                    title_el = card.select_one("a.title")
                    company_el = card.select_one("a.comp-name, a.subTitle")
                    if not title_el or not company_el:
                        continue

                    title = title_el.get_text(" ", strip=True)
                    company = company_el.get_text(" ", strip=True)
                    apply_url = str(title_el.get("href") or url)

                    loc_el = card.select_one("span.locWdth, li.location span")
                    location = loc_el.get_text(" ", strip=True) if loc_el else "India"
                    lower_loc = location.lower()
                    mode = (
                        "Remote"
                        if "remote" in lower_loc or "wfh" in lower_loc
                        else "Hybrid"
                        if "hybrid" in lower_loc
                        else "Onsite"
                    )

                    sal_el = card.select_one("span.sal, li.salary span")
                    stipend_raw = (
                        sal_el.get_text(" ", strip=True) if sal_el else "Check listing"
                    )
                    stipend_min, stipend_max, stipend_text = parse_stipend_inr(stipend_raw)

                    desc_el = card.select_one("span.job-desc, div.job-description")
                    raw_desc = (
                        desc_el.get_text(" ", strip=True)
                        if desc_el
                        else f"{title} internship at {company} ({domain}) in {location}."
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
                            duration="3-6 Months",
                            domain_hint=domain,
                            raw_description=raw_desc[:3000],
                        )
                    )
                    count += 1

        if not listings:
            logger.info("Naukri yielded 0 live items (SPA / anti-bot gated).")
        return listings[:limit]
