from .base import BaseScraper
from .himalayas import HimalayasScraper
from .indeed import IndeedScraper
from .internshala import InternshalaScraper
from .jobicy import JobicyScraper
from .naukri import NaukriScraper
from .public_api import PublicApiScraper
from .unstop import UnstopScraper
from .weworkremotely import WeWorkRemotelyScraper

__all__ = [
    "BaseScraper",
    "InternshalaScraper",
    "UnstopScraper",
    "IndeedScraper",
    "NaukriScraper",
    "WeWorkRemotelyScraper",
    "JobicyScraper",
    "HimalayasScraper",
    "PublicApiScraper",
]
