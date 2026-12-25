from __future__ import annotations

import logging
from typing import Dict, List

import httpx

from models import RawListing
from parser import detect_domain
from .base import BaseScraper

logger = logging.getLogger("scraper.unstop")

DOMAIN_SEARCH_TERMS: Dict[str, str] = {
    "Web Development": "web development",
    "Python Developer": "python developer",
    "Full Stack": "full stack",
    "AI/ML": "machine learning",
    "Data Science": "data science",
    "Cybersecurity": "cyber security",
    "Backend": "backend developer",
}

TECH_EXCLUSIONS = (
    "graphic design",
    "video edit",
    "content writ",
    "social media",
    "marketing",
    "sales",
    "human resource",
    "hr ",
    "telecall",
    "campus ambassador",
    "business development",
    "accounting",
    "finance",
)


def _format_unstop_stipend(job_detail: dict) -> tuple[int, int, str]:
    if not isinstance(job_detail, dict):
        return 0, 0, "Check listing"
    paid_flag = str(job_detail.get("paid_unpaid") or "").lower()
    if paid_flag == "unpaid":
        return 0, 0, "Unpaid"
    if job_detail.get("not_disclosed"):
        return 0, 0, "Undisclosed"

    def _to_int(v: object) -> int:
        try:
            n = int(round(float(v)))  # type: ignore[arg-type]
            return n if n > 0 else 0
        except (TypeError, ValueError):
            return 0

    lo = _to_int(job_detail.get("min_salary"))
    hi = _to_int(job_detail.get("max_salary"))
    if lo == 0 and hi == 0:
        return 0, 0, "Performance / See listing"
    if hi < lo:
        hi = lo
    if lo == 0:
        lo = hi

    pay_in = str(job_detail.get("pay_in") or "monthly").lower()
    suffix = "/month" if "month" in pay_in else ""
    if lo == hi:
        text = f"₹{lo:,}{suffix}"
    else:
        text = f"₹{lo:,} - ₹{hi:,}{suffix}"
    return lo, hi, text


class UnstopScraper(BaseScraper):
    """Live Unstop public JSON API adapter for Indian B.Tech internships with exact URLs."""

    source_name = "Unstop"
    source_slug = "unstop"
    API_URL = "https://unstop.com/api/public/opportunity/search-result"

    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        listings: List[RawListing] = []
        seen_urls: set[str] = set()
        target_domains = domains or list(DOMAIN_SEARCH_TERMS.keys())
        per_domain = max(2, (limit + len(target_domains) - 1) // len(target_domains))

        async with httpx.AsyncClient(
            timeout=12.0,
            follow_redirects=True,
            headers={
                "User-Agent": self.DEFAULT_HEADERS["User-Agent"],
                "Accept": "application/json",
            },
        ) as client:
            for domain in target_domains:
                if len(listings) >= limit:
                    break
                term = DOMAIN_SEARCH_TERMS.get(domain, domain.lower())
                try:
                    resp = await client.get(
                        self.API_URL,
                        params={
                            "opportunity": "internships",
                            "per_page": max(per_domain * 3, 10),
                            "oppstatus": "open",
                            "searchTerm": term,
                        },
                    )
                    if resp.status_code in (403, 429):
                        logger.warning("Unstop returned %s; stopping early.", resp.status_code)
                        break
                    resp.raise_for_status()
                    raw_items = resp.json().get("data", {}).get("data", []) or []
                except Exception as exc:
                    logger.warning("Unstop fetch failed for %s: %s", domain, exc)
                    continue

                count = 0
                for item in raw_items:
                    if count >= per_domain or len(listings) >= limit:
                        break
                    title = str(item.get("title") or "").strip()
                    if not title:
                        continue
                    title_low = f" {title.lower()} "
                    if any(ex in title_low for ex in TECH_EXCLUSIONS):
                        continue

                    seo_url = str(item.get("seo_url") or "").strip()
                    pub_url = str(item.get("public_url") or "").strip().lstrip("/")
                    apply_url = seo_url or (f"https://unstop.com/{pub_url}" if pub_url else "")
                    if not apply_url or "/internships/" not in apply_url or apply_url in seen_urls:
                        continue
                    seen_urls.add(apply_url)

                    org = item.get("organisation") or {}
                    company = str(org.get("name") or "Unstop Employer").strip()

                    job_detail = item.get("jobDetail") or {}
                    jtype = str(job_detail.get("type") or "").lower()
                    locs = job_detail.get("locations") or []
                    loc_names = [
                        str(l.get("city") or l.get("name") or l).strip()
                        if isinstance(l, dict)
                        else str(l).strip()
                        for l in locs
                    ]
                    loc_names = [n for n in loc_names if n]

                    if "wfh" in jtype or "remote" in jtype or str(item.get("region") or "").lower() == "online":
                        mode = "Remote"
                        location = "Remote (India)" if not loc_names else f"{', '.join(loc_names[:2])} / Remote"
                    elif "hybrid" in jtype:
                        mode = "Hybrid"
                        location = ", ".join(loc_names[:2]) or "India (Hybrid)"
                    else:
                        mode = "Onsite"
                        location = ", ".join(loc_names[:2]) or "India"

                    stipend_min, stipend_max, stipend_text = _format_unstop_stipend(job_detail)

                    skills_raw = item.get("required_skills") or []
                    skill_names = [
                        str(s.get("skill_name") or s.get("skill") or "").strip()
                        for s in skills_raw
                        if isinstance(s, dict)
                    ]
                    skill_names = [s for s in skill_names if s]

                    elig_raw = item.get("filters") or []
                    elig_names = [
                        str(f.get("name") or "").strip()
                        for f in elig_raw
                        if isinstance(f, dict) and f.get("name")
                    ]

                    raw_desc_parts = [f"{title} at {company} ({location})."]
                    if skill_names:
                        raw_desc_parts.append(f"Skills required: {', '.join(skill_names)}.")
                    if elig_names:
                        raw_desc_parts.append(f"Eligible: {', '.join(elig_names[:4])}.")
                    raw_desc = " ".join(raw_desc_parts)

                    detected = detect_domain(f"{title} {' '.join(skill_names)}", hint=domain)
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
                            domain_hint=detected,
                            raw_description=raw_desc[:3000],
                        )
                    )
                    count += 1

        return listings[:limit]
