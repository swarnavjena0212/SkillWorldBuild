"""Career Card eligibility engine. Deterministic: rules are data, metrics come from verified evidence.

`sync()` is the only code path that issues a card. It is idempotent: one row per user and card
(unique constraint), the reward is granted through the ledger once (source "career_card:<id>"),
and a revoked card is never re-issued automatically. No AI model is consulted anywhere here.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .. import rewards
from ..learner.context import LearnerContext, build_context
from ..models import User
from ..models_career import CareerCard, CareerCardEvidence, UserCareerCard
from . import metrics
from .notify import audit, notify

TIER_ORDER = {"silver": 1, "gold": 2, "platinum": 3, "diamond": 4}
DISCLAIMER = "A Career Card records verified skills. It does not guarantee an interview, a job or any other outcome."


def now() -> datetime:
    return datetime.now(timezone.utc)


def aware(d: datetime | None) -> datetime | None:
    if d is None:
        return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def new_reference() -> str:
    """Random, unguessable, and unrelated to any internal id."""
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "CC-" + "".join(secrets.choice(alphabet) for _ in range(10))


def active_cards(db: Session) -> list[CareerCard]:
    return list(db.scalars(select(CareerCard).where(CareerCard.is_active.is_(True)).order_by(CareerCard.sort_order, CareerCard.id)))


def evaluate_card(card: CareerCard, values: dict) -> dict:
    checks = [metrics.check(r, values) for r in card.requirements or []]
    met = sum(1 for c in checks if c["met"])
    blocked = [c["label"] for c in checks if not c["available"]]
    return {
        "checks": checks,
        "met": met,
        "total": len(checks),
        "eligible": bool(checks) and met == len(checks),
        "blocked_by": blocked,  # requirements whose module isn't live yet
    }


def _effective_status(uc: UserCareerCard, at: datetime) -> str:
    if uc.status == "unlocked" and uc.expires_at and aware(uc.expires_at) <= at:
        return "expired"
    return uc.status


def _issue(db: Session, user: User, card: CareerCard, uc: UserCareerCard | None, ev: dict, at: datetime, actor: str = "system") -> tuple[UserCareerCard, dict | None]:
    """Mark a card unlocked, snapshot its evidence, and grant the one-time reward."""
    if uc is None:
        uc = UserCareerCard(user_id=user.id, career_card_id=card.id, public_reference=new_reference(), status="unlocked")
        db.add(uc)
    uc.status = "unlocked"
    uc.unlocked_at = at
    uc.seen = False
    uc.expires_at = at + timedelta(days=card.validity_days) if card.validity_days else None
    db.flush()
    db.query(CareerCardEvidence).filter(CareerCardEvidence.user_card_id == uc.id).delete()
    for c in ev["checks"]:
        cur = c["current"]
        value = ", ".join(cur) if isinstance(cur, list) else f"{cur}{'%' if metrics.METRICS[c['metric']]['unit'] == 'percent' else ''}"
        db.add(CareerCardEvidence(user_card_id=uc.id, label=c["label"][:160], value=str(value)[:80], source=c.get("source", "")[:80], public=True))
    granted = None
    r = card.reward or {}
    if r:
        g = rewards.grant(db, user.id, "career_card", card.id, f"Career Card unlocked: {card.title}", xp=int(r.get("xp", 0)), wood=int(r.get("wood", 0)), stone=int(r.get("stone", 0)), gold=int(r.get("gold", 0)), league_points=int(r.get("league_points", 0)), badge=r.get("badge"))
        granted = rewards.to_dict(g) if g else None
    audit(db, None if actor == "system" else user.id, actor, user.id, "card_unlocked", "career_card", card.id, {"reference": uc.public_reference, "tier": card.tier, "reward_granted": bool(granted)})
    notify(db, user.id, "card_unlocked", card.id, f"Career Card unlocked: {card.title}", f"Your {card.tier.title()} card is ready. Tap to see the evidence behind it.", f"/career-cards?card={card.id}")
    return uc, granted


def sync(db: Session, user: User, ctx: LearnerContext | None = None) -> dict:
    """Re-evaluate every active card for this user, issue what's newly earned, expire what's due."""
    ctx = ctx or build_context(db, user)
    values = metrics.compute(ctx)
    at = now()
    mine = {uc.career_card_id: uc for uc in db.scalars(select(UserCareerCard).where(UserCareerCard.user_id == user.id))}
    unlocked, granted = [], []
    for card in active_cards(db):
        ev = evaluate_card(card, values)
        uc = mine.get(card.id)
        if uc is not None and uc.status == "unlocked" and _effective_status(uc, at) == "expired":
            uc.status = "expired"
            audit(db, None, "system", user.id, "card_expired", "career_card", card.id, {"reference": uc.public_reference})
        if not ev["eligible"]:
            continue
        if uc is not None and uc.status in ("unlocked", "revoked", "claimable"):
            continue  # already issued, waiting to be claimed, or removed by an admin
        if card.unlock_mode == "claim":
            if uc is None:
                uc = UserCareerCard(user_id=user.id, career_card_id=card.id, public_reference=new_reference(), status="claimable")
                db.add(uc)
            else:
                uc.status = "claimable"  # an expired pass can be claimed again once the learner qualifies
            audit(db, None, "system", user.id, "card_claimable", "career_card", card.id, {})
            notify(db, user.id, "eligible", card.id, f"You can claim the {card.title}", "You meet every requirement. Claim it from Career Cards.", f"/career-cards?card={card.id}")
            continue
        uc, g = _issue(db, user, card, uc, ev, at)
        unlocked.append(card.id)
        if g:
            granted.append(g)
    try:
        db.commit()
    except IntegrityError:  # a concurrent request issued the same card first; its result stands
        db.rollback()
    return {"values": values, "unlocked": unlocked, "granted": granted}


def claim(db: Session, user: User, card_id: str) -> dict:
    card = db.get(CareerCard, card_id)
    if card is None or not card.is_active:
        raise LookupError("Card not found.")
    uc = db.scalar(select(UserCareerCard).where(UserCareerCard.user_id == user.id, UserCareerCard.career_card_id == card_id))
    if uc is None or uc.status != "claimable":
        raise PermissionError("This card isn't ready to claim.")
    # Re-check at claim time: eligibility must still hold now, not just when it was offered.
    ev = evaluate_card(card, metrics.compute(build_context(db, user)))
    if not ev["eligible"]:
        raise PermissionError("You no longer meet every requirement for this card.")
    uc, g = _issue(db, user, card, uc, ev, now(), actor="learner")
    db.commit()
    return {"reference": uc.public_reference, "granted": g}


def holds(db: Session, user_id: str) -> set[str]:
    """Card ids this user currently holds (unlocked and not expired)."""
    at = now()
    return {uc.career_card_id for uc in db.scalars(select(UserCareerCard).where(UserCareerCard.user_id == user_id, UserCareerCard.status == "unlocked")) if _effective_status(uc, at) == "unlocked"}


def card_dict(card: CareerCard) -> dict:
    return {
        "id": card.id, "title": card.title, "description": card.description, "category": card.category, "tier": card.tier,
        "skill_category": card.skill_category, "design": card.card_design or {}, "unlock_mode": card.unlock_mode,
        "validity_days": card.validity_days, "reward": card.reward, "issuer": "SkillSprint" if card.issuer_type == "skillsprint" else "Employer",
    }


def overview(db: Session, user: User, ctx: LearnerContext | None = None) -> dict:
    """Everything the Career Cards page needs: synced first so the page is never stale."""
    ctx = ctx or build_context(db, user)
    result = sync(db, user, ctx)
    values = result["values"]
    at = now()
    mine = {uc.career_card_id: uc for uc in db.scalars(select(UserCareerCard).where(UserCareerCard.user_id == user.id))}
    owned, available = [], []
    for card in active_cards(db):
        ev = evaluate_card(card, values)
        uc = mine.get(card.id)
        base = card_dict(card) | {"requirements": ev["checks"], "met": ev["met"], "total": ev["total"], "blocked_by": ev["blocked_by"]}
        if uc is not None and uc.status in ("unlocked", "expired", "revoked"):
            evidence = [{"label": e.label, "value": e.value, "source": e.source} for e in db.scalars(select(CareerCardEvidence).where(CareerCardEvidence.user_card_id == uc.id))]
            owned.append(base | {
                "status": _effective_status(uc, at), "reference": uc.public_reference, "is_public": uc.is_public, "seen": uc.seen,
                "unlocked_at": aware(uc.unlocked_at).isoformat() if uc.unlocked_at else None,
                "expires_at": aware(uc.expires_at).isoformat() if uc.expires_at else None, "evidence": evidence,
            })
        else:
            available.append(base | {"status": "claimable" if uc is not None and uc.status == "claimable" else "locked"})
    held = [c for c in owned if c["status"] == "unlocked"]
    return {
        "summary": {
            "unlocked": len(held),
            "total": len(owned) + len(available),
            "highest_tier": max((c["tier"] for c in held), key=lambda t: TIER_ORDER.get(t, 0), default=None),
            "claimable": sum(1 for c in available if c["status"] == "claimable"),
        },
        "owned": owned,
        "available": available,
        "granted": result["granted"],
        "disclaimer": DISCLAIMER,
    }
