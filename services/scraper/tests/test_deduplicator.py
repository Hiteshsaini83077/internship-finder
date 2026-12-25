"""Unit tests for deduplicator.py (SHA-256 parity with apps/web/prisma/seed.ts)."""
from __future__ import annotations

import hashlib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from deduplicator import compute_dedupe_hash, deduplicate_items, normalize_text


def test_normalize_text_trims_lowercases_and_strips_punctuation():
    assert normalize_text("  Acme Tech, Inc.!  ") == "acme tech inc"
    assert normalize_text("Pune / Remote (WFH)") == "pune remote wfh"
    assert normalize_text("AI/ML   Intern\t—  2026") == "ai ml intern 2026"
    assert normalize_text("") == ""


def test_compute_dedupe_hash_matches_ts_seed_formula():
    digest = compute_dedupe_hash("Acme Tech", "Python Backend Intern", "Pune / Remote")
    expected = hashlib.sha256(
        b"acme tech|python backend intern|pune remote"
    ).hexdigest()
    assert digest == expected
    assert len(digest) == 64
    assert digest == digest.lower()


def test_compute_dedupe_hash_is_case_and_punctuation_invariant():
    h1 = compute_dedupe_hash("PixelCraft Studio!", "Frontend Web Dev Intern", "Bengaluru / Remote")
    h2 = compute_dedupe_hash("  pixelcraft   studio ", "frontend web dev intern", "bengaluru remote")
    assert h1 == h2


def test_compute_dedupe_hash_distinguishes_different_locations():
    h_pune = compute_dedupe_hash("ZestPay", "React Intern", "Pune")
    h_mumbai = compute_dedupe_hash("ZestPay", "React Intern", "Mumbai")
    assert h_pune != h_mumbai


def test_deduplicate_items_preserves_first_and_skips_empty_hash():
    items = [
        {"hash": "aaa", "title": "First"},
        {"hash": "bbb", "title": "Second"},
        {"hash": "aaa", "title": "Duplicate"},
        {"hash": "", "title": "Empty"},
        {"hash": "ccc", "title": "Third"},
    ]
    result = deduplicate_items(items, lambda x: x["hash"])
    assert [r["title"] for r in result] == ["First", "Second", "Third"]
