"""Opportunity Hub, applications and sponsored challenges.

Rules that keep this honest:
- Eligibility is deterministic: hold one of the linked cards and meet any extra rules. No AI, no
  invented match percentage; the UI shows the reasons instead.
- An employer only ever sees `shared_snapshot`, built here from what the learner chose to share and
  frozen at submission. Nothing is shared before explicit consent.
- Only an employer or admin moves an application forward, one step at a time. Nothing is ever
  shortlisted or selected automatically, and a learner can only withdraw.
"""

from __future__ import annotations

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..learner.context import LearnerContext, build_context
from ..models import User
from ..models_career import (
    Application,
    ApplicationStatusHistory,
    CareerCard,
    CareerCardEvidence,
    EmployerChallenge,
    EmployerChallengeSubmission,
    EmployerProfile,
    Opportunity,
    OpportunityCard,
    UserCareerCard,
)
from ..models_ecosystem import MissionEvaluation, SkillProofProfile
from . import metrics
from .engine import TIER_ORDER, aware, holds, now
from .notify import audit, notify

STATUSES = ["application_draft", "applied", "under_review", "shortlisted", "interview_scheduled", "selected", "not_selected", "withdrawn"]
STATUS_LABELS = {
    "application_draft": "Draft", "applied": "Applied", "under_review": "Under review", "shortlisted": "Shortlisted",
    "interview_scheduled": "Interview scheduled", "selected": "Selected", "not_selected": "Not selected", "withdrawn": "Withdrawn",
}
# Reviewer moves (employer or admin). One step at a time; final states never change.
REVIEW_MOVES = {
    "applied": {"under_review", "not_selected"},
    "under_review": {"shortlisted", "not_selected"},
    "shortlisted": {"interview_scheduled", "selected", "not_selected"},
    "interview_scheduled": {"selected", "not_selected"},
}
WITHDRAWABLE = {"application_draft", "applied", "under_review", "shortlisted", "interview_scheduled"}
SHARE_KEYS = ["card", "skillproof", "missions", "interviews", "battles"]
GOAL_SKILLS = {"data-analyst": {"SQL", "Data Analytics"}, "business-analytics": {"SQL", "Data Analytics"}, "ai-engineer": {"AI Engineering", "Python"}, "full-stack": {"Python"}, "product-manager": {"Data Analytics"}}


def linked_cards(db: Session, opp_id: str) -> list[CareerCard]:
    return list(db.scalars(select(CareerCard).join(OpportunityCard, OpportunityCard.career_card_id == CareerCard.id).where(OpportunityCard.opportunity_id == opp_id).order_by(CareerCard.sort_order)))


def window(opp: Opportunity) -> str:
    if opp.status != "open":
        return "closed"
    dl = aware(opp.deadline)
    if dl and dl <= now():
        return "closed"
    if dl and dl - now() <= timedelta(days=3):
        return "closing_soon"
    return "open"


def eligibility(db: Session, opp: Opportunity, held: set[str], values: dict) -> dict:
    cards = linked_cards(db, opp.id)
    card_ok = not cards or any(c.id in held for c in cards)
    rules = [metrics.check(r, values) for r in opp.eligibility_rules or []]
    missing = [] if card_ok else [f"Earn one of: {', '.join(c.title for c in cards)}"]
    missing += [r["label"] for r in rules if not r["met"]]
    return {"eligible": card_ok and all(r["met"] for r in rules), "cards": [{"id": c.id, "title": c.title, "tier": c.tier, "held": c.id in held} for c in cards], "rules": rules, "missing": missing}


def reasons(opp: Opportunity, elig: dict, ctx: LearnerContext) -> list[str]:
    """Why this is recommended. Plain facts only, no score."""
    out = [f"You hold the {c['title']} card" for c in elig["cards"] if c["held"]]
    goal = (ctx.goal or {}).get("id")
    if goal and opp.skill_category in GOAL_SKILLS.get(goal, set()):
        out.append(f"Fits your goal: {ctx.goal['label']}")
    if opp.mission_id and any(m["id"] == opp.mission_id and m["passed"] for m in ctx.missions):
        out.append("You've already passed the mission this challenge uses")
    return out


def employer_public(db: Session, employer_id: str | None) -> dict | None:
    if not employer_id:
        return None
    e = db.get(EmployerProfile, employer_id)
    return {"id": e.id, "name": e.name, "verified": e.verified, "is_demo": e.is_demo, "description": e.description} if e else None


def opp_dict(db: Session, opp: Opportunity) -> dict:
    return {
        "id": opp.id, "title": opp.title, "description": opp.description, "type": opp.opportunity_type, "role": opp.role, "skill_category": opp.skill_category,
        "location": opp.location, "work_mode": opp.work_mode, "duration": opp.duration, "experience_level": opp.experience_level,
        "compensation": opp.compensation_details, "positions": opp.positions, "required_skills": opp.required_skills or [],
        "deadline": aware(opp.deadline).isoformat() if opp.deadline else None, "window": window(opp), "status": opp.status,
        "is_demo": opp.is_demo, "mission_id": opp.mission_id, "employer": employer_public(db, opp.employer_id),
    }


def hub(db: Session, user: User, ctx: LearnerContext | None = None) -> list[dict]:
    ctx = ctx or build_context(db, user)
    values = metrics.compute(ctx)
    held = holds(db, user.id)
    apps = {a.opportunity_id: a for a in db.scalars(select(Application).where(Application.user_id == user.id))}
    out = []
    for opp in db.scalars(select(Opportunity).where(Opportunity.status.in_(["open", "closed"])).order_by(Opportunity.deadline)):
        elig = eligibility(db, opp, held, values)
        a = apps.get(opp.id)
        out.append(opp_dict(db, opp) | {"eligibility": elig, "reasons": reasons(opp, elig, ctx), "application": {"id": a.id, "status": a.application_status} if a else None})
        if elig["eligible"] and window(opp) != "closed" and not a:
            notify(db, user.id, "new_opportunity", opp.id, f"You're eligible: {opp.title}", "Your Career Cards make you eligible to apply.", f"/career-cards/opportunities/{opp.id}")
            if window(opp) == "closing_soon":
                notify(db, user.id, "deadline", opp.id, f"Closing soon: {opp.title}", "The application deadline is in 3 days or less.", f"/career-cards/opportunities/{opp.id}")
    db.commit()
    # Eligible and open first, then by deadline.
    out.sort(key=lambda o: (not o["eligibility"]["eligible"], o["window"] == "closed", o["deadline"] or "9999"))
    return out


# ---------------------------------------------------------------- applications

def _best_held_card(db: Session, user_id: str, opp: Opportunity) -> tuple[CareerCard, UserCareerCard] | None:
    held = holds(db, user_id)
    best = None
    for c in linked_cards(db, opp.id) or []:
        if c.id in held and (best is None or TIER_ORDER.get(c.tier, 0) > TIER_ORDER.get(best.tier, 0)):
            best = c
    if best is None:
        return None
    uc = db.scalar(select(UserCareerCard).where(UserCareerCard.user_id == user_id, UserCareerCard.career_card_id == best.id))
    return best, uc


def build_snapshot(db: Session, user: User, opp: Opportunity, share: dict, ctx: LearnerContext | None = None) -> dict:
    """Exactly what the employer will see. Display name plus the items the learner ticked; never
    email, account id, date of birth or raw learning history."""
    ctx = ctx or build_context(db, user)
    snap: dict = {"display_name": user.display_name, "opportunity": opp.title}
    if share.get("card"):
        pair = _best_held_card(db, user.id, opp)
        if pair:
            card, uc = pair
            ev = [{"label": e.label, "value": e.value, "source": e.source} for e in db.scalars(select(CareerCardEvidence).where(CareerCardEvidence.user_card_id == uc.id, CareerCardEvidence.public.is_(True)))]
            snap["card"] = {"title": card.title, "tier": card.tier, "category": card.category, "skill_category": card.skill_category, "motif": (card.card_design or {}).get("motif"), "reference": uc.public_reference, "verify_path": f"/cards/verify/{uc.public_reference}", "issued": aware(uc.unlocked_at).date().isoformat() if uc.unlocked_at else None, "evidence": ev}
    if share.get("skillproof"):
        sp = db.get(SkillProofProfile, user.id)
        if sp and sp.visibility == "public":
            snap["skillproof"] = {"handle": sp.handle, "path": f"/skillproof/{sp.handle}"}
    if share.get("missions"):
        snap["missions"] = [{"title": m["title"], "score": m["score"]} for m in ctx.missions if m["passed"]]
    if share.get("interviews"):
        best: dict[str, int] = {}
        for i in ctx.interviews:
            best[i["category"]] = max(best.get(i["category"], 0), i["overall"])
        snap["interviews"] = [{"category": k, "best_score": v} for k, v in best.items()]
    if share.get("battles"):
        snap["battles"] = {"solved": sum(b["solved"] for b in ctx.battles), "wins": sum(1 for b in ctx.battles if b["rank"] == 1 and (b.get("participants") or 0) >= 2)}
    return snap


def _history(db: Session, app: Application, status: str, role: str, note: str = "") -> None:
    db.add(ApplicationStatusHistory(application_id=app.id, status=status, actor_role=role, note=note[:300]))


def app_dict(db: Session, a: Application, with_history: bool = True) -> dict:
    opp = db.get(Opportunity, a.opportunity_id)
    out = {
        "id": a.id, "opportunity": opp_dict(db, opp) if opp else None, "status": a.application_status, "status_label": STATUS_LABELS.get(a.application_status, a.application_status),
        "share": a.share or {}, "snapshot": a.shared_snapshot or {}, "consent_at": aware(a.consent_timestamp).isoformat() if a.consent_timestamp else None,
        "submitted_at": aware(a.submitted_at).isoformat() if a.submitted_at else None, "can_withdraw": a.application_status in WITHDRAWABLE,
    }
    if with_history:
        out["history"] = [{"status": h.status, "label": STATUS_LABELS.get(h.status, h.status), "by": h.actor_role, "note": h.note, "at": aware(h.created_at).isoformat()}
                          for h in db.scalars(select(ApplicationStatusHistory).where(ApplicationStatusHistory.application_id == a.id).order_by(ApplicationStatusHistory.created_at))]
    return out


def _require_applicable(db: Session, user: User, opp: Opportunity, ctx: LearnerContext) -> None:
    if window(opp) == "closed":
        raise PermissionError("Applications for this opportunity are closed.")
    elig = eligibility(db, opp, holds(db, user.id), metrics.compute(ctx))
    if not elig["eligible"]:
        raise PermissionError("You're not eligible yet: " + "; ".join(elig["missing"]))


def save_draft(db: Session, user: User, opp_id: str, share: dict) -> dict:
    opp = db.get(Opportunity, opp_id)
    if opp is None or opp.status == "draft":
        raise LookupError("Opportunity not found.")
    ctx = build_context(db, user)
    _require_applicable(db, user, opp, ctx)
    a = db.scalar(select(Application).where(Application.user_id == user.id, Application.opportunity_id == opp_id))
    clean = {k: bool(share.get(k, k == "card")) for k in SHARE_KEYS}
    if a is not None and a.application_status == "withdrawn":
        # Re-applying starts a fresh draft; earlier consent never carries over.
        a.application_status, a.consent_timestamp, a.submitted_at = "application_draft", None, None
        _history(db, a, "application_draft", "learner", "Started a new application after withdrawing.")
    elif a is not None and a.application_status != "application_draft":
        raise PermissionError("You've already applied. Withdraw first if you want to change what you share.")
    if a is None:
        a = Application(user_id=user.id, opportunity_id=opp_id, application_status="application_draft")
        db.add(a)
        db.flush()
        _history(db, a, "application_draft", "learner")
    a.share = clean
    pair = _best_held_card(db, user.id, opp)
    a.career_card_id = pair[0].id if pair else None
    a.shared_snapshot = build_snapshot(db, user, opp, clean, ctx)  # preview; frozen again on submit
    db.commit()
    return app_dict(db, a)


def submit(db: Session, user: User, app_id: str, consent: bool) -> dict:
    a = db.get(Application, app_id)
    if a is None or a.user_id != user.id:
        raise LookupError("Application not found.")
    if a.application_status != "application_draft":
        raise PermissionError("This application has already been submitted.")
    if not consent:
        raise ValueError("Please confirm you agree to share the items shown in the preview.")
    opp = db.get(Opportunity, a.opportunity_id)
    ctx = build_context(db, user)
    _require_applicable(db, user, opp, ctx)
    at = now()
    a.shared_snapshot = build_snapshot(db, user, opp, a.share or {}, ctx)
    a.application_status = "applied"
    a.consent_timestamp = at
    a.submitted_at = at
    sp = a.shared_snapshot.get("skillproof")
    a.skillproof_reference = sp["handle"] if sp else None
    _history(db, a, "applied", "learner", "Submitted with consent to share the previewed items.")
    audit(db, user.id, "learner", user.id, "application_submitted", "application", a.id, {"opportunity": opp.id, "shared": sorted(k for k, v in (a.share or {}).items() if v)})
    notify(db, user.id, "status", f"{a.id}:applied", f"Application sent: {opp.title}", "We'll let you know when the status changes.", "/career-cards?tab=applications")
    db.commit()
    return app_dict(db, a)


def withdraw(db: Session, user: User, app_id: str) -> dict:
    a = db.get(Application, app_id)
    if a is None or a.user_id != user.id:
        raise LookupError("Application not found.")
    if a.application_status not in WITHDRAWABLE:
        raise PermissionError("This application can no longer be withdrawn.")
    a.application_status = "withdrawn"
    _history(db, a, "withdrawn", "learner")
    audit(db, user.id, "learner", user.id, "application_withdrawn", "application", a.id, {})
    db.commit()
    return app_dict(db, a)


def review(db: Session, actor: User, role: str, app_id: str, status: str, note: str = "", employer_scope: list[str] | None = None) -> dict:
    """Employer/admin status change. `employer_scope` limits employers to their own opportunities."""
    a = db.get(Application, app_id)
    if a is None or a.application_status == "application_draft" or a.consent_timestamp is None:
        raise LookupError("Application not found.")
    opp = db.get(Opportunity, a.opportunity_id)
    if employer_scope is not None and (opp is None or opp.employer_id not in employer_scope):
        raise LookupError("Application not found.")
    if status not in REVIEW_MOVES.get(a.application_status, set()):
        raise ValueError(f"Can't move from {STATUS_LABELS.get(a.application_status)} to {STATUS_LABELS.get(status, status)}.")
    a.application_status = status
    _history(db, a, status, role, note)
    audit(db, actor.id, role, a.user_id, "application_status", "application", a.id, {"status": status})
    notify(db, a.user_id, "status", f"{a.id}:{status}", f"{opp.title}: {STATUS_LABELS[status]}", note[:200], "/career-cards?tab=applications")
    db.commit()
    return reviewer_view(db, a)


def reviewer_view(db: Session, a: Application) -> dict:
    """What an employer sees: the frozen snapshot and status. No user id, no email."""
    return {"id": a.id, "opportunity_id": a.opportunity_id, "status": a.application_status, "status_label": STATUS_LABELS.get(a.application_status), "snapshot": a.shared_snapshot or {},
            "submitted_at": aware(a.submitted_at).isoformat() if a.submitted_at else None, "next": sorted(REVIEW_MOVES.get(a.application_status, set()))}


# ---------------------------------------------------------------- sponsored challenges

def challenge_dict(db: Session, ch: EmployerChallenge, user: User | None = None) -> dict:
    out = {"id": ch.id, "title": ch.title, "brief": ch.brief, "mission_id": ch.mission_id, "status": ch.status, "is_demo": ch.is_demo, "employer": employer_public(db, ch.employer_id), "opportunity_id": ch.opportunity_id}
    if user is not None:
        sub = db.scalar(select(EmployerChallengeSubmission).where(EmployerChallengeSubmission.challenge_id == ch.id, EmployerChallengeSubmission.user_id == user.id))
        best = db.scalar(select(MissionEvaluation).where(MissionEvaluation.user_id == user.id, MissionEvaluation.mission_id == ch.mission_id).order_by(MissionEvaluation.overall.desc()))
        out["best_score"] = best.overall if best else None
        out["submission"] = {"score": sub.skillsprint_score, "employer_status": sub.employer_status, "at": aware(sub.created_at).isoformat()} if sub else None
    return out


def submit_challenge(db: Session, user: User, challenge_id: str, consent: bool) -> dict:
    ch = db.get(EmployerChallenge, challenge_id)
    if ch is None or ch.status != "published":
        raise LookupError("Challenge not found.")
    if not consent:
        raise ValueError("Please confirm you agree to share your result with the (demo) employer.")
    best = db.scalar(select(MissionEvaluation).where(MissionEvaluation.user_id == user.id, MissionEvaluation.mission_id == ch.mission_id).order_by(MissionEvaluation.overall.desc()))
    if best is None:
        raise PermissionError("Complete the challenge mission first; SkillSprint grades it, then you can share the result.")
    if db.scalar(select(EmployerChallengeSubmission).where(EmployerChallengeSubmission.challenge_id == ch.id, EmployerChallengeSubmission.user_id == user.id)):
        raise PermissionError("You've already shared a result for this challenge.")
    snap = {"display_name": user.display_name, "score": best.overall, "passed": best.passed, "concepts": (best.report or {}).get("concepts", [])[:8], "evaluated_by": "SkillSprint (objective SQL grading)"}
    sub = EmployerChallengeSubmission(challenge_id=ch.id, user_id=user.id, mission_evaluation_id=best.id, skillsprint_score=best.overall, shared_snapshot=snap)
    db.add(sub)
    audit(db, user.id, "learner", user.id, "challenge_shared", "employer_challenge", ch.id, {"score": best.overall})
    db.commit()
    return challenge_dict(db, ch, user)
