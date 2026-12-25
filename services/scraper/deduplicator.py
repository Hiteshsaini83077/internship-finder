from __future__ import annotations

import hashlib
import re
from typing import Iterable, List, TypeVar

T = TypeVar("T")


def normalize_text(value: str) -> str:
    """Normalize a string identically to apps/web/prisma/seed.ts."""
    lowered = (value or "").lower()
    cleaned = re.sub(r"[^a-z0-9\s]", " ", lowered)
    return re.sub(r"\s+", " ", cleaned).strip()


def compute_dedupe_hash(company: str, title: str, location: str) -> str:
    """Compute SHA-256 hex digest of normalized company|title|location."""
    key = f"{normalize_text(company)}|{normalize_text(title)}|{normalize_text(location)}"
    return hashlib.sha256(key.encode("utf-8")).hexdigest()


def deduplicate_items(items: Iterable[T], hash_getter) -> List[T]:
    """Preserve first occurrence of each unique dedupeHash."""
    seen: set[str] = set()
    unique: List[T] = []
    for item in items:
        h = hash_getter(item)
        if not h or h in seen:
            continue
        seen.add(h)
        unique.append(item)
    return unique
