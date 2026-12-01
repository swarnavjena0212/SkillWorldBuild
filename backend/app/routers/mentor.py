"""AI Career Mentor endpoints. Every query is scoped to the signed-in user."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..learner.context import build_context, observations
from ..learner.recommendations import recommend
from ..mentor.graph import run_mentor
from ..mentor.llm import get_llm
from ..models import ChatMessage, Feedback, LearningEvent, Profile, User, VoiceUsage
from ..schemas import ChatIn, FeedbackIn
from ..security import get_current_user
from ..voice.voice_config import language as voice_language

router = APIRouter(prefix="/api/mentor", tags=["mentor"])


def _history(db: Session, user_id: str, limit: int = 30) -> list[ChatMessage]:
    rows = db.scalars(select(ChatMessage).where(ChatMessage.user_id == user_id).order_by(ChatMessage.created_at.desc()).limit(limit))
    return list(reversed(list(rows)))


def _msg_out(m: ChatMessage) -> dict:
    return {"id": m.id, "role": m.role, "content": m.content, "created_at": m.created_at.isoformat(), **(m.meta or {})}


def answer_and_store(db: Session, user: User, message: str, language: str | None = None, channel: str = "text") -> dict:
    """The single path into the mentor for both text and voice. Stores one unified conversation."""
    lang = voice_language(language)
    history = [{"role": m.role, "content": m.content} for m in _history(db, user.id, 6)]
    result = run_mentor(db, user, message, history, get_llm(), reply_instruction=lang.reply_instruction if lang.id != "en" else "", channel=channel)
    if result["mode"] == "offline" and lang.id != "en":
        result["notice"] = (result.get("notice") or "") + " Offline answers are only available in English."
    asked_at = datetime.now(timezone.utc)
    db.add(ChatMessage(user_id=user.id, role="user", content=message, meta={"channel": channel}, created_at=asked_at))
    reply = ChatMessage(
        user_id=user.id,
        created_at=asked_at + timedelta(milliseconds=1),  # keeps question-then-answer order stable
        role="assistant",
        content=result["answer"],
        meta={**{k: result[k] for k in ("question_type", "mode", "notice", "sources", "recommendations")}, "channel": channel, "language": lang.id},
    )
    db.add(reply)
    db.commit()
    return _msg_out(reply)


@router.post("/chat")
def chat(body: ChatIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    return answer_and_store(db, user, body.message.strip(), body.language, "text")


@router.get("/history")
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return [_msg_out(m) for m in _history(db, user.id)]


@router.get("/context")
def context(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    """Everything the mentor knows about the learner, so they can inspect it."""
    ctx = build_context(db, user)
    counts = dict(db.execute(select(LearningEvent.type, func.count()).where(LearningEvent.user_id == user.id).group_by(LearningEvent.type)).all())
    messages = db.scalar(select(func.count()).select_from(ChatMessage).where(ChatMessage.user_id == user.id)) or 0
    return {
        "context": ctx.to_dict(),
        "stored": {"learning_events": counts, "chat_messages": messages},
        "collected": "Only learning activity inside SkillSprint: challenge attempts (correct or not, which checks failed, hints used), skips and project submissions, plus the preferences you chose during onboarding.",
        "not_collected": "No screen, keystroke, browsing, location or device monitoring. Photos used for avatars are never stored with your learning context.",
        "tracking_paused": ctx.tracking_paused,
    }


@router.get("/progress")
def progress(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    ctx = build_context(db, user)
    return {
        "skills": [{"id": s, "active": s == "sql"} for s in (ctx.profile.get("skills") or ["sql"])],
        "summary": ctx.summary,
        "paths": ctx.paths,
        "topics_completed": [c for c in ctx.concepts if c["correct"] >= 1],
        "strengths": ctx.strengths,
        "needs_improvement": ctx.struggles,
        "frequent_mistakes": ctx.frequent_mistakes,
        "trend": ctx.trend,
        "recent_activity": ctx.recent,
        "projects": ctx.projects,
        "observations": observations(ctx),
    }


@router.get("/recommendations")
def recommendations(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return [r.to_dict() for r in recommend(build_context(db, user), limit=8)]


@router.post("/feedback", status_code=201)
def feedback(body: FeedbackIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    if body.message_id:
        owned = db.scalar(select(ChatMessage.id).where(ChatMessage.id == body.message_id, ChatMessage.user_id == user.id))
        if not owned:
            body.message_id = None  # never link feedback to another user's message
    db.add(Feedback(user_id=user.id, message_id=body.message_id, recommendation_id=body.recommendation_id, rating=body.rating, comment=body.comment))
    db.commit()
    return {"ok": True}


class TrackingIn(BaseModel):
    paused: bool


@router.put("/tracking")
def set_tracking(body: TrackingIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    profile = db.get(Profile, user.id) or Profile(user_id=user.id)
    profile.tracking_paused = body.paused
    db.add(profile)
    db.commit()
    return {"tracking_paused": profile.tracking_paused}


@router.delete("/context")
def clear_context(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    """Deletes this user's learning events, mentor conversations, feedback and voice usage records. Account and profile remain."""
    deleted = {}
    for model, key in ((LearningEvent, "learning_events"), (ChatMessage, "chat_messages"), (Feedback, "feedback"), (VoiceUsage, "voice_usage")):
        deleted[key] = db.execute(delete(model).where(model.user_id == user.id)).rowcount
    db.commit()
    return {"deleted": deleted}
