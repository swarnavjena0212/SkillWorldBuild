"""Read-only Career Cards summary for the learner context (mentor, recommendations, Twin).

It never issues, claims or changes a card; only engine.sync() does that. The mentor uses this to
answer "which card can I unlock next?" and "why did I receive this card?" from stored evidence.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models_career import CareerCard, CareerCardEvidence, UserCareerCard
from . import metrics

TIER_ORDER = {"silver": 1, "gold": 2, "platinum": 3, "diamond": 4}


def next_card(candidates: list[dict]) -> dict | None:
    """Pick the locked card the learner is closest to. Each candidate has: id, title, tier,
    met, total, missing (labels), blocked (True if a requirement's module isn't live yet)."""
    # A card that depends on a module that isn't live yet can't be earned, so never suggest it.
    open_ = [c for c in candidates if not c["blocked"] and c["total"] > 0]
    if not open_:
        return None
    # Fewest steps left wins; ties go to the larger share already done, then the lower tier.
    return min(open_, key=lambda c: (len(c["missing"]), -c["met"] / c["total"], TIER_ORDER.get(c["tier"], 99)))


def career_summary(db: Session, ctx) -> dict:
    values = metrics.compute(ctx)
    cards = list(db.scalars(select(CareerCard).where(CareerCard.is_active.is_(True)).order_by(CareerCard.sort_order)))
    rows = {uc.career_card_id: uc for uc in db.scalars(select(UserCareerCard).where(UserCareerCard.user_id == ctx.user_id))}
    held, claimable, candidates = [], [], []
    for c in cards:
        uc = rows.get(c.id)
        if uc is not None and uc.status == "unlocked":
            why = [f"{e.label}: {e.value}" for e in db.scalars(select(CareerCardEvidence).where(CareerCardEvidence.user_card_id == uc.id))]
            held.append({"id": c.id, "title": c.title, "tier": c.tier, "why": why, "at": uc.unlocked_at.isoformat() if uc.unlocked_at else ""})
            continue
        if uc is not None and uc.status == "claimable":
            claimable.append({"id": c.id, "title": c.title, "tier": c.tier})
            continue
        if uc is not None and uc.status == "revoked":
            continue
        checks = [metrics.check(r, values) for r in c.requirements or []]
        candidates.append({
            "id": c.id, "title": c.title, "tier": c.tier, "met": sum(1 for k in checks if k["met"]), "total": len(checks),
            "missing": [k["label"] for k in checks if not k["met"]], "blocked": any(not k["available"] for k in checks),
        })
    held.sort(key=lambda h: h["at"], reverse=True)  # most recently earned first
    return {"held": held, "claimable": claimable, "next": next_card(candidates), "locked": len(candidates)}
