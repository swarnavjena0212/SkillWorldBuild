"""Real-World Missions and the shared SQL sandbox endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..mentor.llm import get_llm
from ..missions import service
from ..models import User
from ..models_ecosystem import MissionEvaluation, MissionSubmission
from ..sandbox.dataset import describe
from ..sandbox.runner import SqlError, run_sql
from ..security import get_current_user
from ..voice.guards import SlidingWindowLimiter

router = APIRouter(prefix="/api", tags=["missions"])
run_limiter = SlidingWindowLimiter(40, 60)
gen_limiter = SlidingWindowLimiter(5, 3600)


class SqlIn(BaseModel):
    sql: str = Field(min_length=1, max_length=5000)


@router.get("/sql/dataset")
def dataset(user: User = Depends(get_current_user)) -> dict:
    return {"id": "shopkart-v1", "name": "ShopKart e-commerce (2025, synthetic)", "dialect": "SQLite", "tables": describe()}


@router.post("/sql/run")
def run(body: SqlIn, user: User = Depends(get_current_user)) -> dict:
    run_limiter.check(user.id)
    try:
        return run_sql(body.sql).to_dict()
    except SqlError as e:
        raise HTTPException(400, str(e)) from e


def _status(db: Session, user_id: str, mission_id: str) -> dict:
    best = db.scalar(select(MissionEvaluation).where(MissionEvaluation.user_id == user_id, MissionEvaluation.mission_id == mission_id).order_by(MissionEvaluation.overall.desc()))
    active = service.current_submission(db, user_id, mission_id)
    solved = sum(1 for a in (active.answers or {}).values() if a.get("correct")) if active else 0
    return {
        "state": "completed" if best and best.passed else "in_progress" if active else "attempted" if best else "new",
        "best_score": best.overall if best else None,
        "tasks_solved": solved,
    }


@router.get("/missions")
def list_missions(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    out = []
    for m in service.visible_missions(db, user.id):
        pm = service.public_mission(m)
        out.append({k: pm[k] for k in ("mission_id", "source", "title", "skill_category", "difficulty", "estimated_minutes", "role", "scenario", "required_concepts", "rewards")} | {"task_count": len(pm["tasks"]), "progress": _status(db, user.id, m.mission_id)})
    return out


def _mission_or_404(db: Session, user: User, mission_id: str):
    m = service.get_mission(db, user.id, mission_id)
    if m is None:
        raise HTTPException(404, "Mission not found")
    return m


@router.get("/missions/{mission_id}")
def mission_detail(mission_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    m = _mission_or_404(db, user, mission_id)
    sub = service.current_submission(db, user.id, mission_id)
    hints = {}
    for t in m.data["tasks"]:
        used = ((sub.answers or {}).get(t["id"], {}).get("hints_used", 0)) if sub else 0
        hints[t["id"]] = t.get("hints", [])[:used]
    return {
        "mission": service.public_mission(m),
        "progress": {"answers": {k: {kk: v.get(kk) for kk in ("sql", "attempts", "correct")} for k, v in (sub.answers or {}).items()} if sub else {}, "findings": sub.findings if sub else "", "hints": hints},
        "status": _status(db, user.id, mission_id),
    }


@router.post("/missions/{mission_id}/tasks/{task_id}/run")
def run_task(mission_id: str, task_id: str, body: SqlIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    run_limiter.check(user.id)
    m = _mission_or_404(db, user, mission_id)
    try:
        return service.run_task(db, user.id, m, task_id, body.sql)
    except KeyError as e:
        raise HTTPException(404, "Task not found") from e


@router.post("/missions/{mission_id}/tasks/{task_id}/hint")
def hint(mission_id: str, task_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    m = _mission_or_404(db, user, mission_id)
    try:
        return service.next_hint(db, user.id, m, task_id)
    except KeyError as e:
        raise HTTPException(404, "Task not found") from e


class ProgressIn(BaseModel):
    answers: dict[str, str] = Field(default_factory=dict)
    findings: str = Field(default="", max_length=6000)


@router.put("/missions/{mission_id}/progress")
def save(mission_id: str, body: ProgressIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    m = _mission_or_404(db, user, mission_id)
    sub = service.save_progress(db, user.id, m, body.answers, body.findings)
    return {"saved_at": sub.updated_at.isoformat()}


class SubmitIn(BaseModel):
    findings: str = Field(default="", max_length=6000)


@router.post("/missions/{mission_id}/submit")
def submit(mission_id: str, body: SubmitIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    m = _mission_or_404(db, user, mission_id)
    ev = service.evaluate(db, user.id, m, body.findings, get_llm())
    return {"evaluation_id": ev.id, **ev.report}


@router.get("/missions/{mission_id}/report")
def latest_report(mission_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    _mission_or_404(db, user, mission_id)
    ev = db.scalar(select(MissionEvaluation).where(MissionEvaluation.user_id == user.id, MissionEvaluation.mission_id == mission_id).order_by(MissionEvaluation.created_at.desc()))
    if ev is None:
        raise HTTPException(404, "No report yet")
    return {"evaluation_id": ev.id, "created_at": ev.created_at.isoformat(), **ev.report}


@router.post("/missions/{mission_id}/restart")
def restart(mission_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    _mission_or_404(db, user, mission_id)
    sub = service.current_submission(db, user.id, mission_id)
    if sub is None:
        prev = db.scalar(select(MissionSubmission).where(MissionSubmission.user_id == user.id, MissionSubmission.mission_id == mission_id).order_by(MissionSubmission.started_at.desc()))
        db.add(MissionSubmission(user_id=user.id, mission_id=mission_id, answers={k: {"sql": v.get("sql", "")} for k, v in (prev.answers or {}).items()} if prev else {}, findings=prev.findings if prev else ""))
        db.commit()
    return {"ok": True}


class GenerateIn(BaseModel):
    focus: str | None = Field(default=None, max_length=40)
    difficulty: str = Field(default="Intermediate", pattern="^(Beginner|Intermediate|Advanced)$")


@router.post("/missions/generate", status_code=201)
def generate(body: GenerateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    gen_limiter.check(user.id)
    m = service.generate(db, user.id, body.focus, body.difficulty, get_llm())
    return {"mission_id": m.mission_id, "source": m.source, "title": m.title}
