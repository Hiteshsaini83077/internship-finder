from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Dict, List

from models import RawListing


class BaseScraper(ABC):
    """Abstract adapter interface implemented by every internship source."""

    source_name: str = "Unknown"
    source_slug: str = "unknown"

    DEFAULT_HEADERS: Dict[str, str] = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept": (
            "text/html,application/xhtml+xml,application/xml;q=0.9,"
            "image/avif,image/webp,*/*;q=0.8"
        ),
        "Accept-Language": "en-IN,en-US;q=0.9,en;q=0.8",
        "Cache-Control": "no-cache",
    }

    @abstractmethod
    async def fetch(self, domains: List[str], limit: int = 10) -> List[RawListing]:
        """
        Fetch up to `limit` raw listings matching any of `domains`.
        Implementations must raise descriptive RuntimeError messages when
        blocked by anti-bot protections so the orchestrator can degrade gracefully.
        """
        raise NotImplementedError
