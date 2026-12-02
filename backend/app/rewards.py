"""Reward Service: the only place rewards are decided. Deterministic rules, idempotent grants.

The LLM never calls this and its output is never an input here. Each (source_type, source_id) can
be granted once per user, so repeating a mission or resubmitting can't farm rewards.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .models_ecosystem import RewardGrant


def grant(db: Session, user_id: str, source_type: str, source_id: str, title: str, *, xp: int = 0, wood: int = 0, stone: int = 0, gold: int = 0, league_points: int = 0, badge: str | None = None) -> RewardGrant | None:
    """Creates the grant if this source hasn't rewarded this user before. Returns None otherwise."""
    existing = db.scalar(select(RewardGrant).where(RewardGrant.user_id == user_id, RewardGrant.source_type == source_type, RewardGrant.source_id == source_id))
    if existing:
        return None
    g = RewardGrant(user_id=user_id, source_type=source_type, source_id=source_id, title=title, xp=max(0, xp), wood=max(0, wood), stone=max(0, stone), gold=max(0, gold), league_points=max(0, league_points), badge=badge)
    db.add(g)
    try:
        db.flush()
    except IntegrityError:  # a concurrent request granted it first
        db.rollback()
        return None
    return g


def to_dict(g: RewardGrant) -> dict:
    return {"id": g.id, "source_type": g.source_type, "source_id": g.source_id, "title": g.title, "xp": g.xp, "wood": g.wood, "stone": g.stone, "gold": g.gold, "league_points": g.league_points, "badge": g.badge, "created_at": g.created_at.isoformat(), "claimed": g.claimed_at is not None}


def pending(db: Session, user_id: str) -> list[RewardGrant]:
    return list(db.scalars(select(RewardGrant).where(RewardGrant.user_id == user_id, RewardGrant.claimed_at.is_(None)).order_by(RewardGrant.created_at)))


def claim(db: Session, user_id: str, ids: list[str]) -> list[RewardGrant]:
    rows = list(db.scalars(select(RewardGrant).where(RewardGrant.user_id == user_id, RewardGrant.id.in_(ids), RewardGrant.claimed_at.is_(None))))
    now = datetime.now(timezone.utc)
    for g in rows:
        g.claimed_at = now
    db.commit()
    return rows


def scaled(base: dict, fraction: float) -> dict:
    """Scale a mission/battle reward table by an objective score fraction (0..1)."""
    f = max(0.0, min(1.0, fraction))
    return {k: int(round(base.get(k, 0) * f)) for k in ("xp", "wood", "stone", "gold", "league_points")}
