"""Practice Arena grading on the server.

The browser sends the learner's SQL; the server runs it on the practice dataset, compares the result
with the answer key, and records the attempt itself with `verified: true`. Attempts reported by
the browser through /api/learning/events can never carry that flag (the field isn't allowed there),
so only server-graded attempts count as evidence on SkillProof.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import curriculum
from ..db import get_db
from ..models import LearningEvent, Profile, User
from ..sandbox.practice import ANSWERS
from ..sandbox.runner import SqlError, compare, expected_result, run_sql
from ..security import get_current_user
from ..voice.guards import SlidingWindowLimiter

router = APIRouter(prefix="/api/practice", tags=["practice"])
check_limiter = SlidingWindowLimiter(30, 60)


class CheckIn(BaseModel):
    sql: str = Field(min_length=1, max_length=5000)
    hints_used: int = Field(default=0, ge=0, le=10)
    # Labels of the browser's pattern hints that didn't pass. Diagnostic only: they help the mentor
    # name the likely mistake but never decide correctness.
    failed_checks: list[str] = Field(default_factory=list, max_length=12)


@router.post("/{challenge_id}/check")
def check(challenge_id: str, body: CheckIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    check_limiter.check(user.id)
    meta = curriculum.challenge(challenge_id)
    answer = ANSWERS.get(challenge_id)
    if meta is None or answer is None:
        raise HTTPException(404, "Challenge not found")
    try:
        result = run_sql(body.sql, dataset="practice")
        correct, message = compare(result, expected_result(answer["sql"], "practice"), answer.get("ordered", False), answer.get("month_keys", False))
        out = {"correct": correct, "message": message, "result": result.to_dict(), "verified": True}
    except SqlError as e:
        correct = False
        out = {"correct": False, "message": str(e), "result": None, "verified": True, "error": str(e)}
    prof = db.get(Profile, user.id)
    if not (prof and prof.tracking_paused):
        db.add(LearningEvent(user_id=user.id, type="challenge_attempt", payload={
            "challengeId": challenge_id,
            "title": meta["title"],
            "skill": "sql",
            "pathId": meta["path"],
            "concept": meta["concept"],
            "difficulty": meta.get("difficulty"),
            "correct": correct,
            "failedChecks": [] if correct else [str(x)[:80] for x in body.failed_checks],
            "hintsUsed": body.hints_used,
            "verified": True,
        }))
        db.commit()
    return out
