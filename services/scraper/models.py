from __future__ import annotations

from datetime import datetime, timezone
from typing import Dict, List, Optional

from pydantic import BaseModel, Field

VALID_DOMAINS = [
    "Web Development",
    "Python Developer",
    "Full Stack",
    "AI/ML",
    "Data Science",
    "Cybersecurity",
    "Backend",
]


class ScrapeRequest(BaseModel):
    domains: List[str] = Field(
        default_factory=lambda: ["Web Development", "Python Developer"]
    )
    sources: List[str] = Field(
        default_factory=lambda: ["internshala", "indeed", "naukri", "public_api"]
    )
    limit_per_source: int = Field(default=10, ge=1, le=50)


class InternshipItem(BaseModel):
    dedupeHash: str
    title: str
    company: str
    source: str  # "Internshala" | "Indeed" | "Naukri" | "PublicAPI"
    applyUrl: str
    location: str
    mode: str  # "Remote" | "Hybrid" | "Onsite"
    stipendMin: int = 0
    stipendMax: int = 0
    stipendText: str = "Unpaid"
    duration: str = "3 Months"
    domain: str
    postedDate: str = Field(
        default_factory=lambda: datetime.now(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z")
    )
    rawDescription: str
    summary: str
    mustHaveSkills: List[str] = Field(default_factory=list)
    niceToHaveSkills: List[str] = Field(default_factory=list)
    resumeChecklist: List[str] = Field(default_factory=list)


class ScrapeResponse(BaseModel):
    synced_count: int
    items: List[InternshipItem]
    sources_summary: Dict[str, str] = Field(default_factory=dict)
    warnings: List[str] = Field(default_factory=list)


class ParseRequest(BaseModel):
    rawDescription: str = Field(..., min_length=10)
    title: Optional[str] = None
    company: Optional[str] = None
    domainHint: Optional[str] = None


class ParseResponse(BaseModel):
    summary: str
    mustHaveSkills: List[str]
    niceToHaveSkills: List[str]
    resumeChecklist: List[str]
    domain: str
    parserUsed: str  # "gemini" | "regex_fallback"


class PdfResumeResponse(BaseModel):
    filename: str
    pageCount: int
    resumeText: str
    skills: List[str]


class TailorRequest(BaseModel):
    title: str = Field(..., min_length=1)
    company: str = Field(..., min_length=1)
    domain: str = Field(default="Web Development")
    summary: str = Field(default="")
    rawDescription: str = Field(default="")
    mustHaveSkills: List[str] = Field(default_factory=list)
    niceToHaveSkills: List[str] = Field(default_factory=list)
    resumeText: str = Field(default="")
    userSkills: List[str] = Field(default_factory=list)


class TailorResponse(BaseModel):
    bullets: List[str]
    coverNote: str
    matchedSkills: List[str]
    missingSkills: List[str]
    generatorUsed: str  # "gemini" | "template_fallback"


class RawListing(BaseModel):
    """Intermediate shape returned by each BaseScraper adapter before AI parsing."""

    title: str
    company: str
    source: str
    apply_url: str
    location: str
    mode: str
    stipend_min: int = 0
    stipend_max: int = 0
    stipend_text: str = "Check listing"
    duration: str = "3 Months"
    domain_hint: str = "Web Development"
    posted_date: str = Field(
        default_factory=lambda: datetime.now(timezone.utc)
        .isoformat()
        .replace("+00:00", "Z")
    )
    raw_description: str
