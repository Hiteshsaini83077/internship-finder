from __future__ import annotations

import logging
from typing import List
from urllib.parse import parse_qs, quote_plus, urlparse

import httpx
from bs4 import BeautifulSoup

from models import RawListing
from parser import parse_stipend_inr
from .base import BaseScraper

logger = logging.getLogger("scraper.indeed")


def _canonical_indeed_url(href: str, data_jk: str = "") -> str:
    """Convert expiring Indeed click-tracking URLs into permanent /viewjob?jk=... URLs."""
    jk = (data_jk or "").strip()
    if not jk and href:
        parsed = urlparse(href)
        qs = parse_qs(parsed.query)
        jk_vals = qs.get("jk") or qs.get("vjk") or []
        if jk_vals:
            jk = jk_vals[0].strip()
    if jk:
        return f"https://in.indeed.com/viewjob?jk={jk}"
    return ""


class IndeedScraper(BaseScraper):
    """Live Indeed India adapter returning canonical direct /viewjob?jk=... posting URLs."""

    source_name = "Indeed"
    source_slug = "indeed"
    BASE_URL = "https://in.indeed.com"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        target_domains = domains or ["Web Development", "Python Developer"]
        per_domain = max(2, (limit + len(target_domains) - 1) // len(target_domains))

        async with httpx.AsyncClient(
            timeout=10.0,
            follow_redirects=True,
            headers=self.DEFAULT_HEADERS,
        ) as client:
            for domain in target_domains:
                if len(listings) >= limit:
                    break
                query = quote_plus(f"{domain} intern")
                url = f"{self.BASE_URL}/jobs?q={query}&l=India"
                try:
                    resp = await client.get(url)
                    if resp.status_code in (403, 429) or "cf-challenge" in resp.text.lower():
                        logger.warning(
                            "Indeed blocked request for %s (status %s); stopping early.",
                            domain,
                            resp.status_code,
                        )
                        break
                    resp.raise_for_status()
                except Exception as exc:
                    logger.warning("Indeed request failed for %s: %s", domain, exc)
                    continue

                soup = BeautifulSoup(resp.text, "html.parser")
                # Select only outer card wrapper to avoid matching nested td.resultContent twice
                cards = soup.select("div.job_seen_beacon")
                count = 0
                for card in cards:
                    if count >= per_domain or len(listings) >= limit:
                        break
                    title_el = card.select_one("h2.jobTitle a, a.jcs-JobTitle")
                    company_el = card.select_one("[data-testid='company-name'], span.companyName")
                    if not title_el or not company_el:
                        continue

                    href = str(title_el.get("href") or "")
                    data_jk = str(title_el.get("data-jk") or "")
                    apply_url = _canonical_indeed_url(href, data_jk)
                    if not apply_url or apply_url in seen_urls:
                        continue
                    seen_urls.add(apply_url)

                    title = title_el.get_text(" ", strip=True)
                    company = company_el.get_text(" ", strip=True)

                    loc_el = card.select_one("[data-testid='text-location'], div.companyLocation")
                    location = loc_el.get_text(" ", strip=True) if loc_el else "India"
                    lower_loc = location.lower()
                    mode = (
                        "Remote"
                        if "remote" in lower_loc
                        else "Hybrid"
                        if "hybrid" in lower_loc
                        else "Onsite"
                    )

                    salary_el = card.select_one(".salary-snippet-container, .metadata.salary-snippet-container")
                    stipend_raw = (
                        salary_el.get_text(" ", strip=True) if salary_el else "Check listing"
                    )
                    stipend_min, stipend_max, stipend_text = parse_stipend_inr(stipend_raw)

                    snippet_el = card.select_one(".job-snippet, [data-testid='jobsnippet_footer'], ul")
                    raw_desc = (
                        snippet_el.get_text(" ", strip=True)
                        if snippet_el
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
                            duration="3 Months",
                            domain_hint=domain,
                            raw_description=raw_desc[:3000],
                        )
                    )
                    count += 1

        if not listings:
            logger.info("Indeed yielded 0 live items (likely blocked by anti-bot).")
        return listings[:limit]
