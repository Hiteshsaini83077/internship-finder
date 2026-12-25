from __future__ import annotations

import logging
import re
from email.utils import parsedate_to_datetime
from datetime import timezone
from typing import List

import httpx
from bs4 import BeautifulSoup

from models import RawListing
from parser import detect_domain
from .base import BaseScraper
from .public_api import _is_tech_role

logger = logging.getLogger("scraper.weworkremotely")


def _strip_html(html: str) -> str:
    soup = BeautifulSoup(html or "", "html.parser")
    return re.sub(r"\s+", " ", soup.get_text(" ", strip=True)).strip()


def _parse_rss_date(value: str) -> str:
    if value:
        try:
            dt = parsedate_to_datetime(value.strip())
            return dt.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
        except Exception:
            pass
    return RawListing.model_fields["posted_date"].default_factory()


class WeWorkRemotelyScraper(BaseScraper):
    """Live We Work Remotely public RSS adapter with exact direct remote-jobs URLs."""

    source_name = "WeWorkRemotely"
    source_slug = "weworkremotely"
    FEED_URLS = [
        "https://weworkremotely.com/categories/remote-programming-jobs.rss",
        "https://weworkremotely.com/categories/remote-full-stack-programming-jobs.rss",
        "https://weworkremotely.com/categories/remote-back-end-programming-jobs.rss",
        "https://weworkremotely.com/categories/remote-front-end-programming-jobs.rss",
    ]

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        allowed_domains = set(domains) if domains else None

        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            headers={"User-Agent": self.DEFAULT_HEADERS["User-Agent"]},
        ) as client:
            for feed_url in self.FEED_URLS:
                if len(listings) >= limit:
                    break
                try:
                    resp = await client.get(feed_url)
                    if resp.status_code in (403, 429):
                        logger.warning("WWR RSS returned %s; stopping early.", resp.status_code)
                        break
                    resp.raise_for_status()
                except Exception as exc:
                    logger.warning("WWR RSS fetch failed (%s): %s", feed_url, exc)
                    continue

                soup = BeautifulSoup(resp.text, "xml")
                for item in soup.find_all("item"):
                    if len(listings) >= limit:
                        break
                    raw_title = (item.title.text if item.title else "").strip()
                    link = (item.link.text if item.link else "").strip()
                    if not (raw_title and link):
                        continue
                    clean_url = link.split("?")[0]
                    if clean_url in seen_urls or "/remote-jobs/" not in clean_url:
                        continue

                    # WWR titles are formatted as "Company: Role Title"
                    if ":" in raw_title:
                        company, title = raw_title.split(":", 1)
                        company = company.strip()
                        title = title.strip()
                    else:
                        company = "Remote Company"
                        title = raw_title

                    if not _is_tech_role(title):
                        continue

                    desc_raw = item.description.text if item.description else ""
                    raw_desc = _strip_html(desc_raw)
                    domain = detect_domain(f"{title} {raw_desc}")
                    if allowed_domains and domain not in allowed_domains:
                        continue

                    seen_urls.add(clean_url)
                    region = (item.find("region").text if item.find("region") else "Remote").strip()
                    pub = item.pubDate.text if item.pubDate else ""

                    listings.append(
                        RawListing(
                            title=title,
                            company=company,
                            source=self.source_name,
                            apply_url=clean_url,
                            location=f"Remote ({region})" if region and "remote" not in region.lower() else (region or "Remote"),
                            mode="Remote",
                            stipend_min=0,
                            stipend_max=0,
                            stipend_text="See listing",
                            duration="3-6 Months",
                            domain_hint=domain,
                            posted_date=_parse_rss_date(pub),
                            raw_description=raw_desc[:3500],
                        )
                    )

        return listings[:limit]
