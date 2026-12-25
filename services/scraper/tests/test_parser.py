"""Unit tests for parser.py covering regex fallback, stipend parsing, Gemini mock, and tailoring."""
from __future__ import annotations

import json
import sys
import types as py_types
from pathlib import Path
from unittest.mock import MagicMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from parser import (
    detect_domain,
    extract_skills_from_text,
    parse_job_description,
    parse_stipend_inr,
    tailor_resume_for_internship,
)


def test_detect_domain_covers_all_seven_domains():
    assert detect_domain("Build React and Tailwind CSS landing pages") == "Web Development"
    assert detect_domain("Write Python FastAPI and Celery scrapers") == "Python Developer"
    assert detect_domain("Full stack MERN developer intern with Next.js") == "Full Stack"
    assert detect_domain("Train PyTorch LLM RAG pipelines with LangChain") == "AI/ML"
    assert detect_domain("Data science churn modeling with Pandas and Power BI") == "Data Science"
    assert detect_domain("OWASP Top 10 pentest using Burp Suite and Wireshark") == "Cybersecurity"
    assert detect_domain("Go microservices backend with Kafka and Redis") == "Backend"


def test_extract_skills_handles_aliases_and_special_tokens():
    text = (
        "Strong in Python, ReactJS, NextJS, Postgres, C++, CI/CD, GenAI, "
        "and RESTful APIs with Scikit Learn."
    )
    skills = set(extract_skills_from_text(text))
    for expected in [
        "Python",
        "React",
        "Next.js",
        "PostgreSQL",
        "C++",
        "CI/CD",
        "LLMs",
        "REST API",
        "Scikit-learn",
    ]:
        assert expected in skills, f"Expected {expected} in {skills}"


def test_extract_skills_empty_input():
    assert extract_skills_from_text("") == []
    assert extract_skills_from_text("   ") == []


def test_parse_stipend_inr_variants():
    assert parse_stipend_inr("₹15,000 - ₹25,000/month")[:2] == (15000, 25000)
    assert parse_stipend_inr("₹15k/month")[:2] == (15000, 15000)
    assert parse_stipend_inr("Unpaid") == (0, 0, "Unpaid")
    assert parse_stipend_inr("") == (0, 0, "Check listing")


def test_parse_job_description_regex_fallback_without_key():
    with patch.dict("os.environ", {"GEMINI_API_KEY": ""}, clear=False):
        res = parse_job_description(
            "Build RAG pipelines using Python, FastAPI, LangChain, PostgreSQL, and Docker.",
            title="Generative AI Intern",
            company="NeuroSpark",
        )
    assert res["parserUsed"] == "regex_fallback"
    assert res["domain"] == "AI/ML"
    assert "hands-on AI/ML work" in res["summary"]
    assert "Python" in res["mustHaveSkills"]
    assert "FastAPI" in res["mustHaveSkills"]
    assert len(res["resumeChecklist"]) >= 2


def _make_fake_google_genai(response_text: str):
    """Build lightweight fake google.genai modules so Gemini tests run without live API/SDK."""
    fake_response = MagicMock()
    fake_response.text = response_text

    fake_client = MagicMock()
    fake_client.models.generate_content.return_value = fake_response

    fake_genai_mod = py_types.ModuleType("google.genai")
    fake_genai_mod.Client = MagicMock(return_value=fake_client)

    fake_types_mod = py_types.ModuleType("google.genai.types")
    fake_types_mod.GenerateContentConfig = MagicMock(side_effect=lambda **kw: kw)
    fake_genai_mod.types = fake_types_mod

    fake_google_mod = py_types.ModuleType("google")
    fake_google_mod.genai = fake_genai_mod

    return {
        "google": fake_google_mod,
        "google.genai": fake_genai_mod,
        "google.genai.types": fake_types_mod,
    }


def test_parse_job_description_uses_mocked_gemini_json():
    payload = {
        "summary": "You will build scalable REST APIs in Python and FastAPI. Great for B.Tech students seeking backend depth.",
        "mustHaveSkills": ["Python", "FastAPI", "PostgreSQL"],
        "niceToHaveSkills": ["Docker", "Redis"],
        "resumeChecklist": ["Link a deployed FastAPI repo", "Show SQL schema work"],
        "domain": "Python Developer",
    }
    fakes = _make_fake_google_genai(f"```json\n{json.dumps(payload)}\n```")
    with patch.dict("os.environ", {"GEMINI_API_KEY": "fake-key"}, clear=False), patch.dict(
        sys.modules, fakes
    ):
        res = parse_job_description(
            "Backend API intern using Python FastAPI and PostgreSQL.",
            title="Python API Intern",
            company="Acme",
        )
    assert res["parserUsed"] == "gemini"
    assert res["domain"] == "Python Developer"
    assert res["mustHaveSkills"] == ["Python", "FastAPI", "PostgreSQL"]
    assert res["niceToHaveSkills"] == ["Docker", "Redis"]


def test_parse_job_description_falls_back_when_gemini_fails():
    fakes = _make_fake_google_genai("not valid json {{{")
    with patch.dict("os.environ", {"GEMINI_API_KEY": "fake-key"}, clear=False), patch.dict(
        sys.modules, fakes
    ):
        res = parse_job_description(
            "Build React and TypeScript interfaces with Tailwind CSS.",
            title="Frontend Intern",
            company="PixelCraft",
        )
    assert res["parserUsed"] == "regex_fallback"
    assert res["domain"] == "Web Development"
    assert "React" in res["mustHaveSkills"]


def test_tailor_resume_template_fallback():
    with patch.dict("os.environ", {"GEMINI_API_KEY": ""}, clear=False):
        res = tailor_resume_for_internship(
            title="Python Backend Intern",
            company="DataWeave",
            domain="Python Developer",
            summary="Build FastAPI scraping pipelines.",
            raw_description="Python, FastAPI, SQL, Redis, Docker",
            must_have_skills=["Python", "FastAPI", "SQL", "Redis"],
            nice_to_have_skills=["Docker"],
            resume_text="Skills: Python, FastAPI, Docker",
            user_skills=["Python", "FastAPI"],
        )
    assert res["generatorUsed"] == "template_fallback"
    assert len(res["bullets"]) == 3
    assert "DataWeave" in res["coverNote"]
    assert "Python" in res["matchedSkills"]
    assert "Redis" in res["missingSkills"]


def test_tailor_resume_uses_mocked_gemini():
    payload = {
        "bullets": [
            "Built FastAPI microservices in Python serving structured JSON endpoints.",
            "Designed PostgreSQL tables and optimized SQL joins for reporting.",
            "Containerized local services using Docker Compose for repeatable testing.",
        ],
        "coverNote": (
            "Hi DataWeave team, I am excited to apply for the Python Backend Intern role. "
            "I bring hands-on Python and FastAPI experience from my college API projects. "
            "I would love to share my GitHub and contribute to your data pipelines."
        ),
    }
    fakes = _make_fake_google_genai(json.dumps(payload))
    with patch.dict("os.environ", {"GEMINI_API_KEY": "fake-key"}, clear=False), patch.dict(
        sys.modules, fakes
    ):
        res = tailor_resume_for_internship(
            title="Python Backend Intern",
            company="DataWeave",
            domain="Python Developer",
            summary="Build FastAPI scraping pipelines.",
            raw_description="Python, FastAPI, SQL",
            must_have_skills=["Python", "FastAPI", "SQL"],
            nice_to_have_skills=["Docker"],
            resume_text="Python, FastAPI, Docker",
            user_skills=["Python", "FastAPI"],
        )
    assert res["generatorUsed"] == "gemini"
    assert len(res["bullets"]) == 3
    assert "DataWeave" in res["coverNote"]
