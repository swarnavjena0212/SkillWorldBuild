"""API for the skill ecosystem: roadmap, SkillProof, interviews, Learning Twin, teams, battles, home.

Every endpoint requires a signed-in user and only touches that user's data, except the public
SkillProof view (owner opt-in) and battle leaderboards (public display names only).
"""

from __future__ import annotations

import re
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..battles import service as battles
from ..career import roadmap as roadmap_svc
from ..career import card as skill_card
from ..career import skillproof
from ..db import get_db
from ..interviews import service as interviews
from ..learner import twin
from ..learner.context import build_context
from ..learner.evidence import GOALS
from ..mentor.llm import get_llm
from ..missions.catalog import MISSION_MAP
from ..models import User
from ..models_ecosystem import (
    AbuseReport,
    Competition,
    CompetitionParticipant,
    CompetitionSubmission,
    InterviewReport,
    InterviewSession,
    InterviewTurn,
    LearnerProfile,
    SkillProofProfile,
    Team,
    TeamMember,
    UserBlock,
)
from ..security import decode_session_token, get_current_user, _token_from_request
from ..teams import service as teams
from ..voice.guards import SlidingWindowLimiter

router = APIRouter(prefix="/api", tags=["ecosystem"])
battle_limiter = SlidingWindowLimiter(12, 60)
interview_limiter = SlidingWindowLimiter(20, 60)
EXPERIENCE = "^(Beginner|Intermediate|Advanced)$"


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------- roadmap

@router.get("/roadmap/goals")
def goals(user: User = Depends(get_current_user)) -> list[dict]:
    return [{"id": k, "label": v, "stages": [s["title"] for s in roadmap_svc.TEMPLATES[k]]} for k, v in GOALS.items()]


@router.get("/roadmap")
def get_roadmap(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return roadmap_svc.get_or_none(db, user) or {"goal": None}


class GoalIn(BaseModel):
    goal_id: str = Field(max_length=40)
    experience: str = Field(default="Beginner", pattern=EXPERIENCE)


@router.put("/roadmap")
def set_goal(body: GoalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    try:
        return roadmap_svc.set_goal(db, user, body.goal_id, body.experience)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


# ---------------------------------------------------------------- SkillProof

class SkillProofIn(BaseModel):
    handle: str | None = Field(default=None, min_length=3, max_length=32)
    headline: str | None = Field(default=None, max_length=120)
    bio: str | None = Field(default=None, max_length=1000)
    visibility: str | None = Field(default=None, pattern="^(private|public|league)$")
    sections: dict[str, bool] | None = None


def _sp_settings(sp: SkillProofProfile) -> dict:
    return {"handle": sp.handle, "headline": sp.headline, "bio": sp.bio, "visibility": sp.visibility, "sections": {s: (sp.sections or {}).get(s, True) for s in skillproof.SECTIONS}}


@router.get("/skillproof")
def my_skillproof(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    sp = skillproof.get_profile(db, user)
    return {"settings": _sp_settings(sp), "passport": skillproof.passport(db, user), "preview": {**skillproof.public_view(db, sp, user), "card": _public_card(db, user, sp)}}


@router.put("/skillproof")
def update_skillproof(body: SkillProofIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    sp = skillproof.get_profile(db, user)
    if body.handle is not None:
        h = body.handle.strip().lower()
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]{2,31}", h):
            raise HTTPException(422, "Use 3-32 lowercase letters, numbers or hyphens.")
        taken = db.scalar(select(SkillProofProfile.user_id).where(SkillProofProfile.handle == h, SkillProofProfile.user_id != user.id))
        if taken:
            raise HTTPException(409, "That handle is taken.")
        sp.handle = h
    for f in ("headline", "bio", "visibility"):
        v = getattr(body, f)
        if v is not None:
            setattr(sp, f, v.strip() if isinstance(v, str) else v)
    if body.sections is not None:
        sp.sections = {s: bool(body.sections.get(s, (sp.sections or {}).get(s, True))) for s in skillproof.SECTIONS}
    db.commit()
    return {"settings": _sp_settings(sp), "preview": {**skillproof.public_view(db, sp, user), "card": _public_card(db, user, sp)}}


@router.get("/skillproof/public/{handle}")
def public_skillproof(handle: str, request: Request, db: Session = Depends(get_db)) -> dict:
    sp = db.scalar(select(SkillProofProfile).where(SkillProofProfile.handle == handle.lower()))
    not_found = HTTPException(404, "This SkillProof profile isn't public.")
    if sp is None or sp.visibility == "private":
        raise not_found
    if sp.visibility == "league":
        # League-only: visible to signed-in SkillSprint learners, not to the open web.
        token = _token_from_request(request)
        if not (token and decode_session_token(token)):
            raise not_found
    user = db.get(User, sp.user_id)
    if user is None:
        raise not_found
    return {**skillproof.public_view(db, sp, user), "card": _public_card(db, user, sp)}


def _public_card(db: Session, user: User, sp: SkillProofProfile) -> dict:
    """The card face with only the fields the owner chose to show. Never grants rewards."""
    v = skill_card.card_view(db, user, sp, grant=False)
    show = v["settings"]["show"]
    face = {k: val for k, val in v["face"].items() if k in ("display_name", "handle", "number", "tier_name") or show.get(k, True)}
    return {"face": face, "theme": v["settings"]["theme"], "finish": v["settings"]["finish"], "disclaimer": v["disclaimer"]}


@router.get("/skillproof/card")
def get_card(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    """Card status. Reaching a new tier grants its one-time reward here (deterministic, via the ledger)."""
    sp = skillproof.get_profile(db, user)
    return skill_card.card_view(db, user, sp)


class CardIn(BaseModel):
    theme: str | None = Field(default=None, max_length=16)
    finish: str | None = Field(default=None, max_length=8)
    show: dict[str, bool] | None = None


@router.put("/skillproof/card")
def update_card(body: CardIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    try:
        return skill_card.update_settings(db, user, body.theme, body.finish, body.show)
    except PermissionError as e:
        raise HTTPException(403, str(e)) from e
    except ValueError as e:
        raise HTTPException(422, str(e)) from e


# ---------------------------------------------------------------- Learning Twin

@router.get("/twin")
def get_twin(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return twin.profile(build_context(db, user))


class CorrectionsIn(BaseModel):
    known_concepts: list[str] | None = Field(default=None, max_length=30)
    dismissed_insights: list[str] | None = Field(default=None, max_length=100)


@router.put("/twin/corrections")
def corrections(body: CorrectionsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    lp = db.get(LearnerProfile, user.id) or LearnerProfile(user_id=user.id, corrections={})
    c = dict(lp.corrections or {})
    if body.known_concepts is not None:
        c["known_concepts"] = sorted({k.strip()[:60] for k in body.known_concepts if k.strip()})
    if body.dismissed_insights is not None:
        c["dismissed_insights"] = sorted({k[:20] for k in body.dismissed_insights})
    lp.corrections = c
    db.add(lp)
    db.commit()
    return c


# ---------------------------------------------------------------- interviews

@router.get("/interviews")
def interview_home(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    history = []
    for rep, sess in db.execute(select(InterviewReport, InterviewSession).join(InterviewSession, InterviewSession.id == InterviewReport.interview_id).where(InterviewReport.user_id == user.id).order_by(InterviewReport.created_at.desc()).limit(20)):
        history.append({"id": sess.id, "category": sess.category, "difficulty": sess.difficulty, "overall": rep.overall, "answered": rep.report.get("answered"), "at": rep.created_at.isoformat()})
    active = db.scalar(select(InterviewSession).where(InterviewSession.user_id == user.id, InterviewSession.status == "active").order_by(InterviewSession.started_at.desc()))
    return {"categories": interviews.categories(), "history": history, "active": active.id if active else None, "ai": get_llm() is not None}


class StartIn(BaseModel):
    category: str = Field(max_length=32)
    difficulty: str = Field(default="Medium", pattern="^(Easy|Medium|Hard)$")
    duration: int = Field(default=15)


def _session(db: Session, user: User, iid: str) -> InterviewSession:
    s = db.get(InterviewSession, iid)
    if s is None or s.user_id != user.id:
        raise HTTPException(404, "Interview not found")
    return s


def _session_view(db: Session, s: InterviewSession) -> dict:
    turns = list(db.scalars(select(InterviewTurn).where(InterviewTurn.interview_id == s.id).order_by(InterviewTurn.idx)))
    open_q = turns[-1].question if turns and turns[-1].answer is None and s.status == "active" else None
    return {
        "id": s.id, "category": s.category, "difficulty": s.difficulty, "duration_min": s.duration_min, "status": s.status, "mode": s.mode,
        "started_at": s.started_at.isoformat(), "total": s.state.get("total"),
        "transcript": [{"question": t.question, "answer": t.answer, "evaluation": t.evaluation} for t in turns if t.answer is not None],
        "current_question": open_q,
    }


@router.post("/interviews", status_code=201)
def start_interview(body: StartIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    interview_limiter.check(user.id)
    for old in db.scalars(select(InterviewSession).where(InterviewSession.user_id == user.id, InterviewSession.status == "active")):
        interviews.finish(db, old, [])  # one active interview at a time
    try:
        s, _ = interviews.start(db, user.id, body.category, body.difficulty, body.duration if body.duration in (10, 15, 20, 30) else 15, build_context(db, user), get_llm())
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    return _session_view(db, s)


@router.get("/interviews/{iid}")
def get_interview(iid: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    s = _session(db, user, iid)
    out = _session_view(db, s)
    rep = db.get(InterviewReport, s.id)
    out["report"] = rep.report if rep else None
    return out


class AnswerIn(BaseModel):
    answer: str = Field(min_length=1, max_length=4000)


@router.post("/interviews/{iid}/answer")
def answer(iid: str, body: AnswerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    interview_limiter.check(user.id)
    s = _session(db, user, iid)
    if s.status != "active":
        raise HTTPException(409, "This interview has ended.")
    try:
        res = interviews.answer(db, s, body.answer.strip(), get_llm())
    except ValueError as e:
        raise HTTPException(409, str(e)) from e
    if res["done"]:
        res["report"] = interviews.finish(db, s, [])
    return res


@router.post("/interviews/{iid}/end")
def end_interview(iid: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    s = _session(db, user, iid)
    return {"report": interviews.finish(db, s, [])}


# ---------------------------------------------------------------- teams

def _team(db: Session, user: User, tid: str) -> Team:
    t = db.get(Team, tid)
    if t is None or teams.member(db, tid, user.id) is None:
        raise HTTPException(404, "Team not found")  # non-members can't tell a private team exists
    return t


@router.get("/teams")
def my_teams(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    rows = db.execute(select(Team, TeamMember).join(TeamMember, TeamMember.team_id == Team.id).where(TeamMember.user_id == user.id).order_by(Team.created_at.desc())).all()
    mine = []
    for t, m in rows:
        count = len(list(db.scalars(select(TeamMember.id).where(TeamMember.team_id == t.id))))
        mine.append({"id": t.id, "name": t.name, "emblem": t.emblem, "status": t.status, "challenge_title": teams.CHALLENGES[t.challenge_id]["title"], "members": count, "roles": len(teams.CHALLENGES[t.challenge_id]["roles"]), "your_role": m.role, "is_owner": t.owner_id == user.id})
    challenges = [{k: c[k] for k in ("id", "title", "difficulty", "problem", "brief", "rewards")} | {"roles": [{"id": r["id"], "title": r["title"]} for r in c["roles"]]} for c in teams.CHALLENGES.values()]
    return {"teams": mine, "challenges": challenges}


class TeamIn(BaseModel):
    challenge_id: str = Field(max_length=60)
    name: str = Field(min_length=2, max_length=60)
    description: str = Field(default="", max_length=280)
    emblem: str = Field(default="spark", pattern="^(spark|rocket|bolt|leaf|star|flame)$")


@router.post("/teams", status_code=201)
def create_team(body: TeamIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    try:
        t = teams.create(db, user, body.challenge_id, body.name, body.description, body.emblem)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    return teams.view(db, t, user.id)


class JoinIn(BaseModel):
    code: str = Field(min_length=4, max_length=16)


@router.post("/teams/join")
def join_team(body: JoinIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    try:
        t = teams.join(db, user, body.code)
    except LookupError as e:
        raise HTTPException(404, str(e)) from e
    except ValueError as e:
        raise HTTPException(409, str(e)) from e
    return teams.view(db, t, user.id)


@router.get("/teams/{tid}")
def team_detail(tid: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return teams.view(db, _team(db, user, tid), user.id)


class RoleIn(BaseModel):
    member_id: str
    role: str


def _member_by_id(db: Session, team: Team, member_id: str) -> TeamMember:
    m = db.get(TeamMember, member_id)
    if m is None or m.team_id != team.id:
        raise HTTPException(404, "Member not found")
    return m


@router.put("/teams/{tid}/roles")
def set_role(tid: str, body: RoleIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    t = _team(db, user, tid)
    m = _member_by_id(db, t, body.member_id)
    try:
        teams.set_role(db, t, user, m.user_id, body.role)
    except PermissionError as e:
        raise HTTPException(403, str(e)) from e
    except (ValueError, LookupError) as e:
        raise HTTPException(409, str(e)) from e
    return teams.view(db, t, user.id)


class WorkIn(BaseModel):
    sql: str | None = Field(default=None, max_length=5000)
    text: str | None = Field(default=None, max_length=5000)
    submit: bool = False


@router.put("/teams/{tid}/work")
def save_work(tid: str, body: WorkIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    t = _team(db, user, tid)
    try:
        res = teams.save_work(db, t, user, {"sql": body.sql, "text": body.text}, body.submit)
    except (ValueError, PermissionError) as e:
        raise HTTPException(409, str(e)) from e
    return {**res, "team": teams.view(db, t, user.id)}


class FinalIn(BaseModel):
    summary: str = Field(min_length=1, max_length=4000)


@router.post("/teams/{tid}/submit")
def final_submit(tid: str, body: FinalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    t = _team(db, user, tid)
    try:
        teams.final_submit(db, t, user, body.summary)
    except PermissionError as e:
        raise HTTPException(403, str(e)) from e
    except ValueError as e:
        raise HTTPException(409, str(e)) from e
    return teams.view(db, t, user.id)


@router.post("/teams/{tid}/leave")
def leave(tid: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    t = _team(db, user, tid)
    if t.status != "forming":
        raise HTTPException(409, "Submitted teams can't be changed.")
    m = teams.member(db, tid, user.id)
    db.delete(m)
    db.flush()
    rest = list(db.scalars(select(TeamMember).where(TeamMember.team_id == tid).order_by(TeamMember.joined_at)))
    if not rest:
        db.delete(t)
    elif t.owner_id == user.id:
        t.owner_id = rest[0].user_id  # ownership passes to the longest-standing member
    db.commit()
    return {"ok": True}


class SafetyIn(BaseModel):
    member_id: str
    reason: str = Field(default="", max_length=500)


@router.post("/teams/{tid}/block")
def block(tid: str, body: SafetyIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    t = _team(db, user, tid)
    m = _member_by_id(db, t, body.member_id)
    if m.user_id == user.id:
        raise HTTPException(422, "You can't block yourself.")
    if not teams.blocked_between(db, user.id, m.user_id):
        db.add(UserBlock(blocker_id=user.id, blocked_id=m.user_id))
    if t.owner_id == user.id and t.status == "forming":
        db.delete(m)  # owners can remove a blocked member from a forming team
    db.commit()
    return {"ok": True, "note": "Blocked. You won't be placed in teams together."}


@router.post("/teams/{tid}/report")
def report(tid: str, body: SafetyIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    t = _team(db, user, tid)
    m = _member_by_id(db, t, body.member_id)
    db.add(AbuseReport(reporter_id=user.id, target_user_id=m.user_id, context=f"team:{t.id}", reason=body.reason or "No reason given"))
    db.commit()
    return {"ok": True, "note": "Thanks. Our team will review this report."}


# ---------------------------------------------------------------- battles

def _comp_card(db: Session, c: Competition, user_id: str, now: datetime) -> dict:
    count = len(list(db.scalars(select(CompetitionParticipant.id).where(CompetitionParticipant.competition_id == c.id))))
    registered = db.scalar(select(CompetitionParticipant.id).where(CompetitionParticipant.competition_id == c.id, CompetitionParticipant.user_id == user_id)) is not None
    return {"id": c.id, "title": c.title, "category": c.category, "difficulty": c.difficulty, "starts_at": c.starts_at.isoformat(), "ends_at": c.ends_at.isoformat(), "status": battles.status(c, now), "participants": count, "registered": registered, "entry": c.config.get("entry"), "rewards": c.config.get("rewards"), "description": c.config.get("description")}


@router.get("/battles")
def list_battles(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    now = _now()
    battles.ensure_schedule(db, now)
    comps = list(db.scalars(select(Competition).order_by(Competition.starts_at)))
    for c in comps:
        battles.finalize(db, c, now)
    cards = [_comp_card(db, c, user.id, now) for c in comps]
    return {"server_time": now.isoformat(), "rules": battles.RULES, "active": [c for c in cards if c["status"] == "active"], "upcoming": [c for c in cards if c["status"] in ("upcoming", "announced")], "completed": [c for c in reversed(cards) if c["status"] == "completed"][:6]}


def _comp(db: Session, cid: str) -> Competition:
    c = db.get(Competition, cid)
    if c is None:
        raise HTTPException(404, "Battle not found")
    return c


@router.get("/battles/{cid}")
def battle_detail(cid: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    now = _now()
    c = _comp(db, cid)
    battles.finalize(db, c, now)
    card = _comp_card(db, c, user.id, now)
    probs = None
    if card["registered"] and card["status"] in ("active", "completed"):
        subs = list(db.scalars(select(CompetitionSubmission).where(CompetitionSubmission.competition_id == cid, CompetitionSubmission.user_id == user.id)))
        probs = battles.problems(c, user.id, subs)
    return {**card, "server_time": now.isoformat(), "rules": battles.RULES, "problems": probs, "leaderboard": battles.leaderboard(db, c, user.id)}


class RegisterIn(BaseModel):
    league: str | None = Field(default=None, max_length=24)


@router.post("/battles/{cid}/register")
def register(cid: str, body: RegisterIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    now = _now()
    c = _comp(db, cid)
    st = battles.status(c, now)
    if st not in ("upcoming", "active"):
        raise HTTPException(409, "Registration is closed for this battle.")
    ok, why = battles.entry_met(c, build_context(db, user).paths)
    if not ok:
        raise HTTPException(403, why)
    if db.scalar(select(CompetitionParticipant.id).where(CompetitionParticipant.competition_id == cid, CompetitionParticipant.user_id == user.id)) is None:
        db.add(CompetitionParticipant(competition_id=cid, user_id=user.id, league=body.league, registered_at=now))
        db.commit()
    return {"registered": True, "message": f"You're registered for {c.title}. It {'is running now' if st == 'active' else 'starts at ' + c.starts_at.isoformat()}."}


class BattleSubmitIn(BaseModel):
    slot: int
    sql: str = Field(min_length=1, max_length=5000)


@router.post("/battles/{cid}/submit")
def battle_submit(cid: str, body: BattleSubmitIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    battle_limiter.check(user.id)
    c = _comp(db, cid)
    try:
        res = battles.submit(db, c, user, body.slot, body.sql, _now())
    except PermissionError as e:
        raise HTTPException(403, str(e)) from e
    except FileExistsError as e:
        raise HTTPException(409, str(e)) from e
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    return res


# ---------------------------------------------------------------- home: what should I do next?

@router.get("/home/next")
def home_next(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    ctx = build_context(db, user)
    rm = roadmap_svc.get_or_none(db, user)
    now = _now()
    battles.ensure_schedule(db, now)
    upcoming = db.scalars(select(Competition).where(Competition.ends_at >= now).order_by(Competition.starts_at)).all()
    nb = next((c for c in upcoming if battles.status(c, now) in ("active", "upcoming")), None)
    passed = {m["id"] for m in ctx.missions if m["passed"]}
    next_mission = next((m for mid, m in MISSION_MAP.items() if mid not in passed), None)
    recs = [r.to_dict() for r in twin.recommend(ctx, limit=3)]
    ins = twin.insights(ctx)
    sp = skillproof.passport(db, user, ctx)
    return {
        "today": recs[0] if recs else None,
        "goal": rm["goal"] if rm else None,
        "roadmap": {"current_stage": next((s["title"] for s in rm["stages"] if s["status"] == "current"), None), "next_action": rm["next_action"], "summary": rm["summary"]} if rm else None,
        "next_mission": {"mission_id": next_mission["mission_id"], "title": next_mission["title"], "difficulty": next_mission["difficulty"], "minutes": next_mission["estimated_minutes"]} if next_mission else None,
        "battle": _comp_card(db, nb, user.id, now) if nb else None,
        "skillproof": {"skills": [s for s in sp["skills"] if s["available"]], "recent": (sp["projects"][-2:] if sp["projects"] else [])},
        "insight": ins[0] if ins else None,
        "recommendations": recs,
    }
