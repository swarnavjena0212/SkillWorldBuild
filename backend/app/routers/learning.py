"""Learning activity ingestion and profile management."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import LearningEvent, Profile, User
from ..schemas import EventIn, ProfileOut, ProfileUpdate
from ..security import get_current_user

router = APIRouter(prefix="/api", tags=["learning"])

# Only these payload keys are kept: learning facts, nothing about devices, screens or keystrokes.
_ALLOWED_KEYS = {"challengeId", "title", "skill", "pathId", "concept", "difficulty", "correct", "failedChecks", "hintsUsed", "score", "projectId", "passed", "historicCompleted"}


def _clean(payload: dict) -> dict:
    out = {k: v for k, v in payload.items() if k in _ALLOWED_KEYS}
    if isinstance(out.get("failedChecks"), list):
        out["failedChecks"] = [str(x)[:80] for x in out["failedChecks"][:10]]
    return out


def store_events(db: Session, user_id: str, events: list[EventIn]) -> int:
    now = datetime.now(timezone.utc)
    for e in events:
        when = e.occurred_at or now
        if when.tzinfo is None:
            when = when.replace(tzinfo=timezone.utc)
        db.add(LearningEvent(user_id=user_id, type=e.type, payload=_clean(e.payload), occurred_at=min(when, now)))
    return len(events)


def _profile(db: Session, user: User) -> Profile:
    profile = db.get(Profile, user.id)
    if not profile:
        profile = Profile(user_id=user.id)
        db.add(profile)
        db.commit()
    return profile


def _profile_out(p: Profile) -> ProfileOut:
    return ProfileOut(
        avatar=p.avatar,
        skills=p.skills or [],
        experience=p.experience,
        goal=p.goal,
        daily_minutes=p.daily_minutes,
        onboarding_step=p.onboarding_step,
        tracking_paused=p.tracking_paused,
    )


@router.get("/profile", response_model=ProfileOut)
def get_profile(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ProfileOut:
    return _profile_out(_profile(db, user))


@router.put("/profile", response_model=ProfileOut)
def update_profile(body: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> ProfileOut:
    p = _profile(db, user)
    data = body.model_dump(exclude_unset=True)
    if "display_name" in data and data["display_name"]:
        user.display_name = data.pop("display_name")
    for key, value in data.items():
        setattr(p, key, value)
    db.commit()
    return _profile_out(p)


@router.post("/learning/events", status_code=202)
def add_events(events: list[EventIn], user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    p = _profile(db, user)
    if p.tracking_paused:
        return {"stored": 0, "paused": True}
    stored = store_events(db, user.id, events[:100])
    db.commit()
    return {"stored": stored, "paused": False}


@router.post("/learning/sync", status_code=202)
def sync_history(events: list[EventIn], user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    """One-time backfill of history recorded before the account had server-side events."""
    p = _profile(db, user)
    count = db.scalar(select(func.count()).select_from(LearningEvent).where(LearningEvent.user_id == user.id)) or 0
    if count or p.tracking_paused:
        return {"stored": 0, "skipped": True}
    stored = store_events(db, user.id, events[:500])
    db.commit()
    return {"stored": stored, "skipped": False}
