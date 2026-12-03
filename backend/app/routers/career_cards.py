"""Career Cards for learners, the Opportunity Hub, applications, notifications and public verification.

Learners can read their own cards, claim a card the engine marked claimable, choose whether a card
is publicly verifiable, and apply/withdraw. They can't set eligibility, unlock state or outcomes.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..career_cards import engine, notify, opportunities as opps
from ..career_cards.permissions import role_of
from ..db import get_db
from ..learner.context import build_context
from ..models import User
from ..models_career import Application, AuditLog, CareerCard, CareerCardEvidence, EmployerChallenge, Opportunity, UserCareerCard
from ..security import get_current_user
from ..voice.guards import SlidingWindowLimiter

router = APIRouter(prefix="/api", tags=["career-cards"])
verify_limiter = SlidingWindowLimiter(60, 60)


def _http(fn, *a, **kw):
    try:
        return fn(*a, **kw)
    except LookupError as e:
        raise HTTPException(404, str(e)) from e
    except PermissionError as e:
        raise HTTPException(403, str(e)) from e
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@router.get("/career-cards")
def overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return engine.overview(db, user) | {"role": role_of(db, user)}


@router.post("/career-cards/{card_id}/claim")
def claim(card_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return _http(engine.claim, db, user, card_id)


class VisibilityIn(BaseModel):
    is_public: bool


@router.post("/career-cards/{card_id}/visibility")
def visibility(card_id: str, body: VisibilityIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    uc = db.scalar(select(UserCareerCard).where(UserCareerCard.user_id == user.id, UserCareerCard.career_card_id == card_id))
    if uc is None or uc.status == "claimable":
        raise HTTPException(404, "You don't hold this card.")
    uc.is_public = body.is_public
    notify.audit(db, user.id, "learner", user.id, "card_visibility", "career_card", card_id, {"is_public": body.is_public})
    db.commit()
    return {"is_public": uc.is_public, "reference": uc.public_reference}


class SeenIn(BaseModel):
    card_ids: list[str] = Field(max_length=50)


@router.post("/career-cards/seen")
def seen(body: SeenIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    for uc in db.scalars(select(UserCareerCard).where(UserCareerCard.user_id == user.id, UserCareerCard.career_card_id.in_(body.card_ids))):
        uc.seen = True
    db.commit()
    return {"ok": True}


HISTORY_LABELS = {
    "card_unlocked": "Card unlocked", "card_claimable": "Became eligible to claim", "card_expired": "Card expired", "card_revoked": "Card revoked by SkillSprint",
    "card_visibility": "Changed public verification", "application_submitted": "Applied", "application_withdrawn": "Withdrew application",
    "application_status": "Application status changed", "challenge_shared": "Shared a challenge result",
}


@router.get("/career-cards/history")
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    titles = {c.id: c.title for c in db.scalars(select(CareerCard))}
    opp_titles = {a.id: o.title for a, o in db.execute(select(Application, Opportunity).join(Opportunity, Opportunity.id == Application.opportunity_id).where(Application.user_id == user.id))}
    out = []
    for row in db.scalars(select(AuditLog).where(AuditLog.subject_user_id == user.id).order_by(AuditLog.created_at.desc()).limit(200)):
        subject = titles.get(row.entity_id) or opp_titles.get(row.entity_id) or row.entity_id
        detail = {k: v for k, v in (row.detail or {}).items() if k in ("tier", "status", "is_public", "score", "reference")}
        out.append({"action": row.action, "label": HISTORY_LABELS.get(row.action, row.action), "subject": subject, "by": row.actor_role, "detail": detail, "at": engine.aware(row.created_at).isoformat()})
    return out


# ---------------------------------------------------------------- opportunity hub

@router.get("/opportunities")
def hub(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return opps.hub(db, user)


@router.get("/opportunities/{opp_id}")
def opportunity(opp_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    o = db.get(Opportunity, opp_id)
    if o is None or o.status == "draft":
        raise HTTPException(404, "Opportunity not found.")
    ctx = build_context(db, user)
    elig = opps.eligibility(db, o, engine.holds(db, user.id), engine.metrics.compute(ctx))
    a = db.scalar(select(Application).where(Application.user_id == user.id, Application.opportunity_id == opp_id))
    ch = db.scalar(select(EmployerChallenge).where(EmployerChallenge.opportunity_id == opp_id))
    return opps.opp_dict(db, o) | {"eligibility": elig, "reasons": opps.reasons(o, elig, ctx), "application": opps.app_dict(db, a) if a else None,
                                   "challenge": opps.challenge_dict(db, ch, user) if ch else None, "share_options": opps.SHARE_KEYS, "disclaimer": engine.DISCLAIMER}


class DraftIn(BaseModel):
    share: dict[str, bool] = Field(default_factory=dict)


@router.post("/opportunities/{opp_id}/application")
def draft(opp_id: str, body: DraftIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return _http(opps.save_draft, db, user, opp_id, body.share)


class ConsentIn(BaseModel):
    consent: bool = False


@router.post("/applications/{app_id}/submit")
def submit(app_id: str, body: ConsentIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return _http(opps.submit, db, user, app_id, body.consent)


@router.post("/applications/{app_id}/withdraw")
def withdraw(app_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return _http(opps.withdraw, db, user, app_id)


@router.get("/applications")
def my_applications(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return [opps.app_dict(db, a) for a in db.scalars(select(Application).where(Application.user_id == user.id).order_by(Application.updated_at.desc()))]


@router.post("/challenges/{challenge_id}/submit")
def challenge_submit(challenge_id: str, body: ConsentIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return _http(opps.submit_challenge, db, user, challenge_id, body.consent)


# ---------------------------------------------------------------- notifications

@router.get("/notifications")
def notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return notify.pending(db, user.id)


class IdsIn(BaseModel):
    ids: list[str] = Field(max_length=100)


@router.post("/notifications/delivered")
def delivered(body: IdsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return {"marked": notify.mark_delivered(db, user.id, body.ids)}


@router.get("/notifications/preferences")
def get_prefs(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return {"prefs": notify.preferences(db, user.id), "labels": notify.KINDS}


@router.put("/notifications/preferences")
def put_prefs(body: dict[str, bool], user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return {"prefs": notify.set_preferences(db, user.id, body), "labels": notify.KINDS}


# ---------------------------------------------------------------- public verification (no sign-in)

@router.get("/cards/verify/{reference}")
def verify(reference: str, request: Request, db: Session = Depends(get_db)) -> dict:
    """Only what a card holder chose to make verifiable. Never email, ids or learning history."""
    verify_limiter.check(request.client.host if request.client else "anon")  # per caller, slows reference guessing
    uc = db.scalar(select(UserCareerCard).where(UserCareerCard.public_reference == reference[:24]))
    if uc is None or not uc.is_public or uc.status == "claimable":
        raise HTTPException(404, "No public Career Card has this reference.")
    card = db.get(CareerCard, uc.career_card_id)
    holder = db.get(User, uc.user_id)
    status = engine._effective_status(uc, engine.now())
    evidence = [] if status == "revoked" else [{"label": e.label, "value": e.value, "source": e.source}
                                               for e in db.scalars(select(CareerCardEvidence).where(CareerCardEvidence.user_card_id == uc.id, CareerCardEvidence.public.is_(True)))]
    return {
        "reference": uc.public_reference, "status": status, "valid": status == "unlocked",
        "card": {"title": card.title, "tier": card.tier, "category": card.category, "skill_category": card.skill_category, "description": card.description, "design": card.card_design or {}},
        "holder": holder.display_name if holder else "SkillSprint learner",
        "issued_by": "SkillSprint", "issued_at": engine.aware(uc.unlocked_at).date().isoformat() if uc.unlocked_at else None,
        "expires_at": engine.aware(uc.expires_at).date().isoformat() if uc.expires_at else None,
        "evidence": evidence, "how_verified": "Requirements are checked automatically by SkillSprint from server-graded work: SQL run in a sandbox, mission reports and mock interview reports. No AI model decides who earns a card.",
        "disclaimer": engine.DISCLAIMER,
    }
