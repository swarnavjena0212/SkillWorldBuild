"""Read-only access to the curriculum (paths, challenges, concepts)."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

_PATH = Path(__file__).resolve().parent.parent / "data" / "curriculum.json"


@lru_cache
def curriculum() -> dict:
    return json.loads(_PATH.read_text(encoding="utf-8"))


def sql() -> dict:
    return curriculum()["skills"]["sql"]


def challenge(cid: str) -> dict | None:
    c = sql()["challenges"].get(cid)
    return {"id": cid, **c} if c else None


def paths() -> list[dict]:
    return sql()["paths"]


def path_title(pid: str) -> str:
    return next((p["title"] for p in paths() if p["id"] == pid), pid)


def challenges_for_concept(concept: str) -> list[dict]:
    return [{"id": k, **v} for k, v in sql()["challenges"].items() if v["concept"] == concept]
