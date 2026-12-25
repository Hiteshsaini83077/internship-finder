"""Unit tests for Pydantic v2 unified schema validation in models.py."""
from __future__ import annotations

import sys
from pathlib import Path

import pytest
from pydantic import ValidationError

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from models import (
    VALID_DOMAINS,
    InternshipItem,
    ParseRequest,
    ScrapeRequest,
    ScrapeResponse,
    TailorRequest,
    TailorResponse,
)


def test_scrape_request_defaults_and_limits():
    req = ScrapeRequest()
    assert req.limit_per_source == 10
    assert "internshala" in req.sources
    assert "public_api" in req.sources

    with pytest.raises(ValidationError):
        ScrapeRequest(limit_per_source=0)

    with pytest.raises(ValidationError):
        ScrapeRequest(limit_per_source=100)


def test_internship_item_contract_matches_nextjs():
    item = InternshipItem(
        dedupeHash="a" * 64,
        title="Python Backend Intern",
        company="Acme Tech",
        source="Internshala",
        applyUrl="https://internshala.com/example",
        location="Pune / Remote",
        mode="Remote",
        stipendMin=15000,
        stipendMax=20000,
        stipendText="₹15,000 - ₹20,000/month",
        duration="3 Months",
        domain="Python Developer",
        rawDescription="Build FastAPI services with SQL.",
        summary="Hands-on backend API internship. Great for B.Tech students.",
        mustHaveSkills=["Python", "FastAPI", "SQL"],
        niceToHaveSkills=["Docker"],
        resumeChecklist=["Highlight a REST API project"],
    )
    dumped = item.model_dump()
    assert dumped["domain"] in VALID_DOMAINS
    assert dumped["postedDate"].endswith("Z")

    resp = ScrapeResponse(synced_count=1, items=[item])
    assert resp.synced_count == 1
    assert len(resp.items) == 1
    assert resp.warnings == []


def test_parse_request_rejects_short_description():
    with pytest.raises(ValidationError):
        ParseRequest(rawDescription="too short")

    ok = ParseRequest(rawDescription="Build REST APIs with Python, FastAPI, and SQL.")
    assert ok.title is None


def test_tailor_request_and_response_schema():
    req = TailorRequest(title="Frontend Intern", company="PixelCraft")
    assert req.domain == "Web Development"
    resp = TailorResponse(
        bullets=["Built React apps", "Improved Core Web Vitals"],
        coverNote="Excited to apply. Strong React fit. Looking forward to chatting.",
        matchedSkills=["React"],
        missingSkills=["TypeScript"],
        generatorUsed="template_fallback",
    )
    assert len(resp.bullets) == 2
