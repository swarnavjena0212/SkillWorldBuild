"""Deterministic metrics the eligibility engine can check. Every value comes from server-verified
evidence (graded practice, mission reports, interview reports, battle results, team submissions),
never from the browser and never from an AI model.

Admins build card rules from these keys. A metric whose skill module isn't live yet is marked
`available: False`; rules using it simply can't be met yet, and the UI says why.
"""

from __future__ import annotations

from typing import Callable

from ..learner.context import LearnerContext

TIER_RANK = {"none": 0, "practised": 1, "demonstrated": 2, "project_proven": 3}


def _sql_tier(ctx: LearnerContext) -> int:
    from ..career.skillproof import skill_levels  # local import: skillproof imports learner context

    sql = next(s for s in skill_levels(ctx) if s["id"] == "sql")
    return TIER_RANK[sql["tier"]]


def _team_projects(ctx: LearnerContext) -> int:
    return ctx.team_projects


# key -> definition. `fn` returns a number, or a list for "includes_all" rules.
METRICS: dict[str, dict] = {
    "verified_challenges": {"label": "Challenges verified by the server", "source": "Server-graded practice", "unit": "count", "available": True,
                            "fn": lambda c: c.summary.get("verified_unique", 0)},
    "verified_accuracy": {"label": "Verified accuracy", "source": "Server-graded practice", "unit": "percent", "available": True,
                          "fn": lambda c: c.summary.get("verified_accuracy_pct", 0) if c.summary.get("verified_attempts") else 0},
    "sql_concepts": {"label": "SQL topics demonstrated", "source": "Server-graded practice", "unit": "list", "available": True,
                     "fn": lambda c: sorted(k for k, v in (c.summary.get("verified_by_path") or {}).items() if v >= 1)},
    "missions_passed": {"label": "Real-world missions passed", "source": "Mission reports", "unit": "count", "available": True,
                        "fn": lambda c: sum(1 for m in c.missions if m["passed"])},
    "best_mission_score": {"label": "Best mission score", "source": "Mission reports", "unit": "score", "available": True,
                           "fn": lambda c: max((m["score"] for m in c.missions), default=0)},
    "sql_interview_best": {"label": "Best SQL mock interview score", "source": "Interview reports", "unit": "score", "available": True,
                           "fn": lambda c: max((i["overall"] for i in c.interviews if i["category"] == "sql"), default=0)},
    "analyst_interview_best": {"label": "Best Data Analyst mock interview score", "source": "Interview reports", "unit": "score", "available": True,
                               "fn": lambda c: max((i["overall"] for i in c.interviews if i["category"] == "data-analyst"), default=0)},
    "any_interview_best": {"label": "Best mock interview score", "source": "Interview reports", "unit": "score", "available": True,
                           "fn": lambda c: max((i["overall"] for i in c.interviews), default=0)},
    "team_projects": {"label": "Team challenges contributed to", "source": "Team submissions", "unit": "count", "available": True, "fn": _team_projects},
    "battle_solves": {"label": "Live Battle problems solved", "source": "Battle results", "unit": "count", "available": True,
                      "fn": lambda c: sum(b["solved"] for b in c.battles)},
    "battle_wins": {"label": "Live Battles won (2+ players)", "source": "Battle results", "unit": "count", "available": True,
                    "fn": lambda c: sum(1 for b in c.battles if b["rank"] == 1 and (b.get("participants") or 0) >= 2)},
    "active_days_last7": {"label": "Days with verified practice in the last 7", "source": "Server-graded practice", "unit": "count", "available": True,
                          "fn": lambda c: c.summary.get("verified_active_days_last7", 0)},
    "sql_evidence_level": {"label": "SQL evidence level (1 Practised, 2 Demonstrated, 3 Project-proven)", "source": "SkillProof", "unit": "level", "available": True,
                           "fn": _sql_tier},
    "python_verified": {"label": "Python challenges verified", "source": "Python module (coming soon)", "unit": "count", "available": False, "fn": lambda c: 0},
    "ai_projects": {"label": "AI Engineering projects passed", "source": "AI Engineering module (coming soon)", "unit": "count", "available": False, "fn": lambda c: 0},
}

OPS = {">=", "==", "includes_all"}


def validate_rules(rules: list) -> list[dict]:
    """Admin input check: known metric, known operator, sensible value. Raises ValueError."""
    clean = []
    if not isinstance(rules, list) or not rules:
        raise ValueError("A card needs at least one requirement.")
    for r in rules:
        if not isinstance(r, dict):
            raise ValueError("Each requirement must be an object.")
        m, op, v = r.get("metric"), r.get("op"), r.get("value")
        if m not in METRICS:
            raise ValueError(f"Unknown metric: {m}")
        if op not in OPS:
            raise ValueError(f"Unknown operator: {op}")
        if op == "includes_all":
            if not isinstance(v, list) or not all(isinstance(x, str) for x in v):
                raise ValueError("includes_all needs a list of values.")
        elif not isinstance(v, (int, float)) or v < 0:
            raise ValueError("Numeric requirements need a non-negative number.")
        label = str(r.get("label") or "").strip()[:160]
        clean.append({"metric": m, "op": op, "value": v, "label": label or default_label(m, op, v)})
    return clean


def default_label(metric: str, op: str, value) -> str:
    d = METRICS[metric]
    if op == "includes_all":
        return f"{d['label']}: {', '.join(value)}"
    suffix = "%" if d["unit"] == "percent" else ""
    return f"{d['label']} {'at least' if op == '>=' else 'exactly'} {value}{suffix}"


def compute(ctx: LearnerContext) -> dict:
    return {k: d["fn"](ctx) for k, d in METRICS.items()}


def check(rule: dict, values: dict) -> dict:
    """Evaluate one rule. Returns met + a human-readable progress string."""
    d = METRICS.get(rule["metric"])
    cur = values.get(rule["metric"])
    if d is None:
        return {**rule, "met": False, "current": None, "progress": "Unknown requirement", "available": False}
    if rule["op"] == "includes_all":
        have = set(cur or [])
        need = list(rule["value"])
        got = [x for x in need if x in have]
        return {**rule, "met": len(got) == len(need), "current": got, "progress": f"{len(got)}/{len(need)}", "available": d["available"], "source": d["source"]}
    if rule["op"] == "==":
        met = cur == rule["value"]
    else:
        met = (cur or 0) >= rule["value"]
    unit = "%" if d["unit"] == "percent" else ""
    progress = f"{cur}{unit}" if d["unit"] in ("percent", "score", "level") else f"{min(cur or 0, rule['value']) if isinstance(rule['value'], (int, float)) else cur}/{rule['value']}"
    return {**rule, "met": bool(met), "current": cur, "progress": progress, "available": d["available"], "source": d["source"]}


Checker = Callable[[dict, dict], dict]
