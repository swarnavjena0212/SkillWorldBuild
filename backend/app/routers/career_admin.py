"""Employer and admin endpoints for Career Cards. Every route checks the role on the server.

Employers see only consented applications to their own opportunities, as the frozen snapshot the
learner approved. Admins manage cards (rules validated against the metric registry), opportunities,
employers and roles. Every change is written to the audit log.
"""

from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..career_cards import engine, metrics, opportunities as opps
from ..career_cards.notify import audit, notify
from ..career_cards.permissions import employer_ids, require_admin, require_employer, role_of
from ..db import get_db
from ..models import User
from ..models_career import (
    Application,
    AuditLog,
    CareerCard,
    EmployerChallenge,
    EmployerChallengeSubmission,
    EmployerMember,
    EmployerProfile,
    Opportunity,
    OpportunityCard,
    UserCareerCard,
)

employer = APIRouter(prefix="/api/employer", tags=["employer"])
admin = APIRouter(prefix="/api/admin", tags=["admin"])

TIERS = ["silver", "gold", "platinum", "diamond"]
CATEGORIES = ["skill", "opportunity", "excellence"]
OPP_TYPES = ["internship", "full_time", "interview", "mentorship", "project", "challenge"]


def _scope(db: Session, user: User) -> list[str] | None:
    """None = admin (every employer); otherwise the employers this user belongs to."""
    return None if role_of(db, user) == "admin" else employer_ids(db, user)


def _own_opp(db: Session, user: User, opp_id: str) -> Opportunity:
    o = db.get(Opportunity, opp_id)
    scope = _scope(db, user)
    if o is None or (scope is not None and o.employer_id not in scope):
        raise HTTPException(404, "Opportunity not found.")
    return o


# ---------------------------------------------------------------- employer

@employer.get("/me")
def employer_me(user: User = Depends(require_employer), db: Session = Depends(get_db)) -> dict:
    scope = _scope(db, user)
    q = select(EmployerProfile) if scope is None else select(EmployerProfile).where(EmployerProfile.id.in_(scope))
    return {"role": role_of(db, user), "employers": [opps.employer_public(db, e.id) for e in db.scalars(q)]}


@employer.get("/opportunities")
def employer_opps(user: User = Depends(require_employer), db: Session = Depends(get_db)) -> list[dict]:
    scope = _scope(db, user)
    q = select(Opportunity) if scope is None else select(Opportunity).where(Opportunity.employer_id.in_(scope))
    out = []
    for o in db.scalars(q.order_by(Opportunity.created_at)):
        counts = dict(db.execute(select(Application.application_status, func.count()).where(Application.opportunity_id == o.id, Application.consent_timestamp.is_not(None)).group_by(Application.application_status)).all())
        out.append(opps.opp_dict(db, o) | {"applicants": sum(counts.values()), "by_status": counts, "cards": [c.id for c in opps.linked_cards(db, o.id)]})
    return out


class OppIn(BaseModel):
    id: str | None = Field(default=None, pattern=r"^[a-z0-9-]{3,60}$")
    employer_id: str | None = None
    title: str = Field(min_length=3, max_length=120)
    description: str = Field(min_length=10, max_length=4000)
    opportunity_type: str
    role: str = Field(default="", max_length=80)
    skill_category: str = Field(default="SQL", max_length=40)
    location: str = Field(default="", max_length=80)
    work_mode: str = Field(default="remote", pattern="^(remote|hybrid|onsite)$")
    duration: str = Field(default="", max_length=40)
    experience_level: str = Field(default="entry", max_length=16)
    compensation_details: str | None = Field(default=None, max_length=120)
    positions: int | None = Field(default=None, ge=1, le=1000)
    required_skills: list[str] = Field(default_factory=list, max_length=20)
    eligibility_rules: list[dict] = Field(default_factory=list, max_length=10)
    deadline: datetime | None = None
    mission_id: str | None = None
    status: str = Field(default="draft", pattern="^(draft|open|closed)$")
    cards: list[str] = Field(default_factory=list, max_length=10)
    is_demo: bool = False


def _apply_opp(db: Session, o: Opportunity, body: OppIn) -> None:
    if body.opportunity_type not in OPP_TYPES:
        raise HTTPException(400, "Unknown opportunity type.")
    rules = []
    if body.eligibility_rules:
        try:
            rules = metrics.validate_rules(body.eligibility_rules)
        except ValueError as e:
            raise HTTPException(400, str(e)) from e
    for k in ("title", "description", "opportunity_type", "role", "skill_category", "location", "work_mode", "duration", "experience_level", "compensation_details", "positions", "required_skills", "deadline", "mission_id", "status"):
        setattr(o, k, getattr(body, k))
    o.eligibility_rules = rules
    known = {c for c in db.scalars(select(CareerCard.id))}
    if any(c not in known for c in body.cards):
        raise HTTPException(400, "Unknown Career Card in the linked cards.")
    db.query(OpportunityCard).filter(OpportunityCard.opportunity_id == o.id).delete()
    for c in body.cards:
        db.add(OpportunityCard(opportunity_id=o.id, career_card_id=c))


@employer.post("/opportunities")
def employer_create(body: OppIn, user: User = Depends(require_employer), db: Session = Depends(get_db)) -> dict:
    scope = _scope(db, user)
    emp_id = body.employer_id or (scope[0] if scope else None)
    if scope is not None and emp_id not in scope:
        raise HTTPException(403, "You can only post for your own organisation.")
    emp = db.get(EmployerProfile, emp_id) if emp_id else None
    if emp is None:
        raise HTTPException(400, "Choose an employer profile.")
    oid = body.id or f"opp-{engine.new_reference()[3:].lower()}"
    if db.get(Opportunity, oid):
        raise HTTPException(409, "An opportunity with this id already exists.")
    o = Opportunity(id=oid, employer_id=emp.id, title=body.title, description=body.description, opportunity_type=body.opportunity_type, is_demo=emp.is_demo or body.is_demo)
    db.add(o)
    db.flush()
    _apply_opp(db, o, body)
    if role_of(db, user) != "admin" and not emp.verified and o.status == "open":
        o.status = "draft"  # unverified organisations publish only after an admin reviews them
    audit(db, user.id, role_of(db, user), None, "opportunity_created", "opportunity", o.id, {"status": o.status})
    db.commit()
    return opps.opp_dict(db, o)


@employer.patch("/opportunities/{opp_id}")
def employer_update(opp_id: str, body: OppIn, user: User = Depends(require_employer), db: Session = Depends(get_db)) -> dict:
    o = _own_opp(db, user, opp_id)
    emp = db.get(EmployerProfile, o.employer_id) if o.employer_id else None
    _apply_opp(db, o, body)
    if role_of(db, user) != "admin" and emp is not None and not emp.verified and o.status == "open":
        o.status = "draft"
    audit(db, user.id, role_of(db, user), None, "opportunity_updated", "opportunity", o.id, {"status": o.status})
    db.commit()
    return opps.opp_dict(db, o)


@employer.get("/opportunities/{opp_id}/applicants")
def applicants(opp_id: str, user: User = Depends(require_employer), db: Session = Depends(get_db)) -> list[dict]:
    o = _own_opp(db, user, opp_id)
    rows = db.scalars(select(Application).where(Application.opportunity_id == o.id, Application.consent_timestamp.is_not(None), Application.application_status != "application_draft").order_by(Application.submitted_at))
    return [opps.reviewer_view(db, a) for a in rows]


class StatusIn(BaseModel):
    status: str
    note: str = Field(default="", max_length=300)


@employer.post("/applications/{app_id}/status")
def employer_status(app_id: str, body: StatusIn, user: User = Depends(require_employer), db: Session = Depends(get_db)) -> dict:
    try:
        return opps.review(db, user, role_of(db, user), app_id, body.status, body.note, employer_scope=_scope(db, user))
    except LookupError as e:
        raise HTTPException(404, str(e)) from e
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@employer.get("/challenges")
def employer_challenges(user: User = Depends(require_employer), db: Session = Depends(get_db)) -> list[dict]:
    scope = _scope(db, user)
    q = select(EmployerChallenge) if scope is None else select(EmployerChallenge).where(EmployerChallenge.employer_id.in_(scope))
    out = []
    for ch in db.scalars(q):
        subs = db.scalars(select(EmployerChallengeSubmission).where(EmployerChallengeSubmission.challenge_id == ch.id).order_by(EmployerChallengeSubmission.skillsprint_score.desc()))
        out.append(opps.challenge_dict(db, ch) | {"submissions": [{"id": s.id, "snapshot": s.shared_snapshot, "skillsprint_score": s.skillsprint_score, "employer_status": s.employer_status, "employer_note": s.employer_note} for s in subs]})
    return out


class ChallengeIn(BaseModel):
    employer_id: str | None = None
    opportunity_id: str | None = None
    mission_id: str = Field(min_length=3, max_length=80)
    title: str = Field(min_length=3, max_length=120)
    brief: str = Field(min_length=10, max_length=2000)


@employer.post("/challenges")
def create_challenge(body: ChallengeIn, user: User = Depends(require_employer), db: Session = Depends(get_db)) -> dict:
    from ..missions.catalog import MISSION_MAP

    scope = _scope(db, user)
    emp_id = body.employer_id or (scope[0] if scope else None)
    if emp_id is None or (scope is not None and emp_id not in scope) or db.get(EmployerProfile, emp_id) is None:
        raise HTTPException(403, "You can only sponsor challenges for your own organisation.")
    if body.mission_id not in MISSION_MAP:
        raise HTTPException(400, "Sponsored challenges use one of SkillSprint's graded missions, so results stay objective.")
    emp = db.get(EmployerProfile, emp_id)
    ch = EmployerChallenge(employer_id=emp_id, opportunity_id=body.opportunity_id, mission_id=body.mission_id, title=body.title, brief=body.brief, is_demo=emp.is_demo,
                           status="published" if (emp.verified or role_of(db, user) == "admin") else "draft")
    db.add(ch)
    db.flush()
    audit(db, user.id, role_of(db, user), None, "challenge_created", "employer_challenge", ch.id, {"status": ch.status})
    db.commit()
    return opps.challenge_dict(db, ch)


class SubmissionStatusIn(BaseModel):
    status: str = Field(pattern="^(reviewed|invited|not_progressed)$")
    note: str = Field(default="", max_length=500)


@employer.post("/challenge-submissions/{sub_id}")
def review_submission(sub_id: str, body: SubmissionStatusIn, user: User = Depends(require_employer), db: Session = Depends(get_db)) -> dict:
    s = db.get(EmployerChallengeSubmission, sub_id)
    ch = db.get(EmployerChallenge, s.challenge_id) if s else None
    scope = _scope(db, user)
    if s is None or ch is None or (scope is not None and ch.employer_id not in scope):
        raise HTTPException(404, "Submission not found.")
    s.employer_status = body.status
    s.employer_note = body.note  # the employer's own evaluation, kept separate from SkillSprint's score
    audit(db, user.id, role_of(db, user), s.user_id, "challenge_reviewed", "employer_challenge", ch.id, {"status": body.status})
    notify(db, s.user_id, "challenge", f"{s.id}:{body.status}", f"{ch.title}: {body.status.replace('_', ' ')}", body.note[:200], "/career-cards?tab=opportunities")
    db.commit()
    return {"id": s.id, "employer_status": s.employer_status}


# ---------------------------------------------------------------- admin

class CardIn(BaseModel):
    id: str = Field(pattern=r"^[a-z0-9-]{3,60}$")
    title: str = Field(min_length=3, max_length=80)
    description: str = Field(min_length=10, max_length=1000)
    category: str
    tier: str
    skill_category: str = Field(max_length=40)
    card_design: dict = Field(default_factory=dict)
    requirements: list[dict]
    unlock_mode: str = Field(default="auto", pattern="^(auto|claim)$")
    validity_days: int | None = Field(default=None, ge=1, le=3650)
    reward: dict | None = None
    is_active: bool = True
    sort_order: int = 100


def _clean_reward(r: dict | None) -> dict | None:
    if not r:
        return None
    out = {k: max(0, min(2000, int(r.get(k, 0) or 0))) for k in ("xp", "wood", "stone", "gold", "league_points")}
    if r.get("badge"):
        out["badge"] = str(r["badge"])[:60]
    return out


@admin.get("/metrics")
def admin_metrics(user: User = Depends(require_admin)) -> list[dict]:
    return [{"key": k, "label": d["label"], "source": d["source"], "unit": d["unit"], "available": d["available"]} for k, d in metrics.METRICS.items()]


@admin.get("/cards")
def admin_cards(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    out = []
    for c in db.scalars(select(CareerCard).order_by(CareerCard.sort_order)):
        holders = db.scalar(select(func.count()).select_from(UserCareerCard).where(UserCareerCard.career_card_id == c.id, UserCareerCard.status == "unlocked"))
        out.append(engine.card_dict(c) | {"requirements": c.requirements, "is_active": c.is_active, "sort_order": c.sort_order, "holders": holders})
    return out


@admin.put("/cards")
def admin_upsert_card(body: CardIn, user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    if body.category not in CATEGORIES or body.tier not in TIERS:
        raise HTTPException(400, "Unknown category or tier.")
    try:
        rules = metrics.validate_rules(body.requirements)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
    c = db.get(CareerCard, body.id)
    created = c is None
    if created:
        c = CareerCard(id=body.id)
        db.add(c)
    for k in ("title", "description", "category", "tier", "skill_category", "card_design", "unlock_mode", "validity_days", "is_active", "sort_order"):
        setattr(c, k, getattr(body, k))
    c.requirements = rules
    c.reward = _clean_reward(body.reward)
    audit(db, user.id, "admin", None, "card_created" if created else "card_updated", "career_card", c.id, {"requirements": rules, "tier": c.tier})
    db.commit()
    return engine.card_dict(c) | {"requirements": c.requirements, "is_active": c.is_active}


@admin.get("/opportunities")
def admin_opps(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    return employer_opps(user, db)


@admin.get("/applications")
def admin_applications(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.scalars(select(Application).where(Application.consent_timestamp.is_not(None)).order_by(Application.submitted_at.desc()).limit(200))
    return [opps.reviewer_view(db, a) for a in rows]


@admin.post("/applications/{app_id}/status")
def admin_status(app_id: str, body: StatusIn, user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    try:
        return opps.review(db, user, "admin", app_id, body.status, body.note)
    except LookupError as e:
        raise HTTPException(404, str(e)) from e
    except ValueError as e:
        raise HTTPException(400, str(e)) from e


@admin.get("/unlocks")
def admin_unlocks(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    rows = db.execute(select(UserCareerCard, CareerCard, User).join(CareerCard, CareerCard.id == UserCareerCard.career_card_id).join(User, User.id == UserCareerCard.user_id).order_by(UserCareerCard.created_at.desc()).limit(200))
    return [{"id": uc.id, "card": c.title, "tier": c.tier, "holder": u.display_name, "status": engine._effective_status(uc, engine.now()), "reference": uc.public_reference,
             "unlocked_at": engine.aware(uc.unlocked_at).isoformat() if uc.unlocked_at else None} for uc, c, u in rows]


class RevokeIn(BaseModel):
    reason: str = Field(min_length=3, max_length=300)


@admin.post("/user-cards/{user_card_id}/revoke")
def admin_revoke(user_card_id: str, body: RevokeIn, user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    uc = db.get(UserCareerCard, user_card_id)
    if uc is None:
        raise HTTPException(404, "Not found.")
    uc.status = "revoked"
    audit(db, user.id, "admin", uc.user_id, "card_revoked", "career_card", uc.career_card_id, {"reason": body.reason})
    db.commit()
    return {"status": uc.status}


@admin.get("/audit")
def admin_audit(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    return [{"action": a.action, "entity": a.entity, "entity_id": a.entity_id, "actor_role": a.actor_role, "detail": a.detail, "at": engine.aware(a.created_at).isoformat()}
            for a in db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(300))]


@admin.get("/employers")
def admin_employers(user: User = Depends(require_admin), db: Session = Depends(get_db)) -> list[dict]:
    out = []
    for e in db.scalars(select(EmployerProfile)):
        members = [u.display_name for u in db.scalars(select(User).join(EmployerMember, EmployerMember.user_id == User.id).where(EmployerMember.employer_id == e.id))]
        out.append(opps.employer_public(db, e.id) | {"members": members})
    return out


class EmployerIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    description: str = Field(default="", max_length=2000)
    website: str | None = Field(default=None, max_length=200)
    verified: bool = False
    is_demo: bool = False


@admin.post("/employers")
def admin_create_employer(body: EmployerIn, user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    e = EmployerProfile(name=body.name, description=body.description, website=body.website, verified=body.verified, is_demo=body.is_demo)
    db.add(e)
    db.flush()
    audit(db, user.id, "admin", None, "employer_created", "employer", e.id, {"verified": e.verified})
    db.commit()
    return opps.employer_public(db, e.id)


class MemberIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)


@admin.post("/employers/{employer_id}/members")
def admin_add_member(employer_id: str, body: MemberIn, user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    e = db.get(EmployerProfile, employer_id)
    target = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if e is None or target is None:
        raise HTTPException(404, "Employer or user not found.")
    if not db.scalar(select(EmployerMember).where(EmployerMember.employer_id == e.id, EmployerMember.user_id == target.id)):
        db.add(EmployerMember(employer_id=e.id, user_id=target.id))
    if target.role == "learner":
        target.role = "employer"
    audit(db, user.id, "admin", target.id, "employer_member_added", "employer", e.id, {})
    db.commit()
    return {"ok": True, "role": target.role}


class RoleIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    role: str = Field(pattern="^(learner|employer|admin)$")


@admin.post("/users/role")
def admin_set_role(body: RoleIn, user: User = Depends(require_admin), db: Session = Depends(get_db)) -> dict:
    target = db.scalar(select(User).where(User.email == body.email.strip().lower()))
    if target is None:
        raise HTTPException(404, "User not found.")
    if target.id == user.id and body.role != "admin":
        raise HTTPException(400, "You can't remove your own admin role.")
    target.role = body.role
    audit(db, user.id, "admin", target.id, "role_changed", "user", target.id, {"role": body.role})
    db.commit()
    return {"ok": True, "role": target.role}
