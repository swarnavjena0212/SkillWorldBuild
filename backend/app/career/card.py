"""SkillProof Card: a credit-card-style badge whose design upgrades with verified evidence.

Tiers unlock from server-verified evidence only (the same rules SkillProof uses), so a card can't
be upgraded from the browser. The first time a learner reaches a tier, the Reward Service grants a
one-time reward (source "card:<tier>"); it can never be claimed twice. The card is a badge, not a
payment card: no network logos, no payment-style number, and it says so.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from typing import Callable

from sqlalchemy.orm import Session

from .. import rewards
from ..learner.context import LearnerContext, build_context
from ..models import User
from ..models_ecosystem import SkillProofProfile
from .skillproof import get_profile, skill_levels

FINISHES = ["matte", "gloss", "holo"]
FIELDS = ["level", "skill_tier", "missions", "verified", "since"]
DEFAULT_SETTINGS = {"theme": "classic", "finish": "gloss", "show": {f: True for f in FIELDS}}


@dataclass
class Req:
    label: str
    current: Callable[[dict], float]
    target: float

    def status(self, e: dict) -> dict:
        cur = self.current(e)
        return {"label": self.label, "current": min(cur, self.target), "target": self.target, "met": cur >= self.target}


def evidence(ctx: LearnerContext) -> dict:
    skills = {s["id"]: s for s in skill_levels(ctx)}
    s = ctx.summary
    return {
        "verified": s.get("verified_unique", 0),
        "verified_acc": s.get("verified_accuracy_pct", 0),
        "missions_passed": sum(1 for m in ctx.missions if m["passed"]),
        "best_interview": max((i["overall"] for i in ctx.interviews), default=0),
        "battle_solves": sum(b["solved"] for b in ctx.battles),
        "sql_tier": skills["sql"]["tier"],
        "sql_level": skills["sql"]["level"],
    }


TIER_RANK = {"none": 0, "practised": 1, "demonstrated": 2, "project_proven": 3}

TIERS: list[dict] = [
    {"id": "classic", "name": "Classic", "tagline": "Every journey starts here.", "reqs": [], "reward": None},
    {"id": "silver", "name": "Silver", "tagline": "Practice is turning into skill.",
     "reqs": [Req("Solve 3 challenges verified by the server", lambda e: e["verified"], 3)],
     "reward": {"xp": 100, "wood": 20, "stone": 10, "gold": 5, "badge": "card-silver"}},
    {"id": "gold", "name": "Gold", "tagline": "SQL demonstrated, not just claimed.",
     "reqs": [Req("Solve 8 verified challenges", lambda e: e["verified"], 8), Req("Keep verified accuracy at 70%+", lambda e: e["verified_acc"] if e["verified"] else 0, 70)],
     "reward": {"xp": 200, "wood": 35, "stone": 25, "gold": 15, "badge": "card-gold"}},
    {"id": "platinum", "name": "Platinum", "tagline": "Proven on a real business problem.",
     "reqs": [Req("Reach the Demonstrated level in SQL", lambda e: 1 if TIER_RANK[e["sql_tier"]] >= 2 else 0, 1), Req("Pass a real-world mission", lambda e: e["missions_passed"], 1)],
     "reward": {"xp": 350, "wood": 60, "stone": 45, "gold": 30, "league_points": 50, "badge": "card-platinum"}},
    {"id": "quantum", "name": "Quantum", "tagline": "Interview-ready and battle-tested.",
     "reqs": [Req("Pass 3 real-world missions", lambda e: e["missions_passed"], 3), Req("Score 70+ in a mock interview", lambda e: e["best_interview"], 70), Req("Solve 2 problems in Live Battles", lambda e: e["battle_solves"], 2)],
     "reward": {"xp": 600, "wood": 100, "stone": 80, "gold": 60, "league_points": 120, "badge": "card-quantum"}},
]
TIER_IDS = [t["id"] for t in TIERS]


def card_number(handle: str) -> str:
    """A stable SkillProof ID derived from the public handle. Not an account id, not a payment number."""
    h = hashlib.sha256(f"skillproof:{handle}".encode()).hexdigest().upper()
    return f"SP-{h[:4]}-{h[4:8]}"


def settings_of(sp: SkillProofProfile) -> dict:
    raw = sp.card or {}
    show = {f: bool((raw.get("show") or {}).get(f, True)) for f in FIELDS}
    return {"theme": raw.get("theme", "classic"), "finish": raw.get("finish", "gloss") if raw.get("finish") in FINISHES else "gloss", "show": show}


def evaluate(db: Session, user: User, ctx: LearnerContext | None = None, grant: bool = True) -> dict:
    """Tier status, the highest unlocked tier, and any one-time rewards newly granted."""
    ctx = ctx or build_context(db, user)
    e = evidence(ctx)
    tiers, unlocked, granted = [], [], []
    for t in TIERS:
        reqs = [r.status(e) for r in t["reqs"]]
        ok = all(r["met"] for r in reqs) and (not unlocked or unlocked[-1] == TIER_IDS[TIER_IDS.index(t["id"]) - 1])
        if ok:
            unlocked.append(t["id"])
            if grant and t["reward"]:
                r = t["reward"]
                g = rewards.grant(db, user.id, "card", t["id"], f"SkillProof Card upgraded to {t['name']}", xp=r["xp"], wood=r.get("wood", 0), stone=r.get("stone", 0), gold=r.get("gold", 0), league_points=r.get("league_points", 0), badge=r.get("badge"))
                if g:
                    granted.append(rewards.to_dict(g))
        tiers.append({"id": t["id"], "name": t["name"], "tagline": t["tagline"], "unlocked": ok, "requirements": reqs, "reward": t["reward"]})
    if granted:
        db.commit()
    return {"tiers": tiers, "unlocked": unlocked, "highest": unlocked[-1], "granted": granted, "evidence": e}


def card_view(db: Session, user: User, sp: SkillProofProfile, ctx: LearnerContext | None = None, grant: bool = True) -> dict:
    ev = evaluate(db, user, ctx, grant=grant)
    if ev["granted"]:
        # A tier was just earned: show it off by switching to it (the learner can switch back).
        sp.card = {**settings_of(sp), "theme": ev["highest"]}
        db.commit()
    st = settings_of(sp)
    if st["theme"] not in ev["unlocked"]:
        st["theme"] = ev["highest"]  # a theme is only shown once it's earned
    e = ev["evidence"]
    return {
        **ev,
        "settings": st,
        "face": {
            "display_name": user.display_name,
            "handle": sp.handle,
            "number": card_number(sp.handle),
            "since": user.created_at.year,
            "tier_name": next(t["name"] for t in TIERS if t["id"] == st["theme"]),
            "level": e["sql_level"],
            "skill_tier": e["sql_tier"],
            "missions": e["missions_passed"],
            "verified": e["verified"],
        },
        "disclaimer": "A SkillProof achievement card. Not a payment card.",
    }


def update_settings(db: Session, user: User, theme: str | None, finish: str | None, show: dict | None) -> dict:
    sp = get_profile(db, user)
    ev = evaluate(db, user, grant=False)
    cur = settings_of(sp)
    if theme is not None:
        if theme not in TIER_IDS:
            raise ValueError("Unknown card theme.")
        if theme not in ev["unlocked"]:
            raise PermissionError("Earn this tier first to use its theme.")
        cur["theme"] = theme
    if finish is not None:
        if finish not in FINISHES:
            raise ValueError("Unknown finish.")
        cur["finish"] = finish
    if show is not None:
        cur["show"] = {f: bool(show.get(f, cur["show"][f])) for f in FIELDS}
    sp.card = cur
    db.commit()
    return card_view(db, user, sp, grant=False)
