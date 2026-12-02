"""Interview Service: an adaptive interviewer.

After every answer the engine scores it, then decides the next question from that score:
weak answer -> an easier follow-up on the same concept (finding the gap), strong answer -> a
harder question on a new concept, otherwise a new concept at the same level. With Claude
configured, answers are scored and follow-ups written by the model (structured output, validated);
without it, a keyword rubric is used and the interview is labelled "rubric mode".
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import curriculum, rewards
from ..learner.context import LearnerContext
from ..mentor.llm import LLMUnavailable, MentorLLM, structured
from ..models import LearningEvent, Profile
from ..models_ecosystem import InterviewReport, InterviewSession, InterviewTurn
from .bank import BANK, CATEGORIES

log = logging.getLogger("skillsprint.interviews")

START_LEVEL = {"Easy": 1, "Medium": 2, "Hard": 3}
QUESTIONS_FOR = {10: 4, 15: 5, 20: 6, 30: 8}

EVAL_SCHEMA = {
    "type": "object",
    "properties": {
        "score": {"type": "integer", "description": "0-100 quality of the answer"},
        "covered": {"type": "array", "items": {"type": "string"}},
        "missing": {"type": "array", "items": {"type": "string"}},
        "feedback": {"type": "string"},
        "follow_up": {"type": "string", "description": "One probing follow-up question, or empty if none is needed"},
    },
    "required": ["score", "covered", "missing", "feedback", "follow_up"],
    "additionalProperties": False,
}


def _clamp(v: object) -> int:
    try:
        return max(0, min(100, int(v)))  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return 0


def rubric_score(answer: str, q: dict) -> dict:
    a = (answer or "").lower()
    covered = [kp["label"] for kp in q["key_points"] if any(k in a for k in kp["keywords"])]
    missing = [kp["label"] for kp in q["key_points"] if kp["label"] not in covered]
    words = len(a.split())
    score = round(100 * len(covered) / max(1, len(q["key_points"])))
    if words < 12:
        score = min(score, 40)
    feedback = ("Good: " + "; ".join(covered) + ". " if covered else "") + ("To strengthen it, cover: " + "; ".join(missing) + "." if missing else "You covered the key points.")
    return {"score": score, "covered": covered, "missing": missing, "feedback": feedback, "follow_up": "", "mode": "rubric"}


def ai_score(llm: MentorLLM, answer: str, q: dict, category: str) -> dict:
    data = structured(
        llm,
        f"You are a fair, encouraging {category} interviewer. Score the candidate's answer 0-100 against the key points, "
        "naming which key points they covered and missed (use the given labels). Give one or two sentences of constructive feedback. "
        "If the answer is partial or vague, write one probing follow-up question about the same concept; otherwise leave follow_up empty.",
        f"QUESTION: {q['question']}\nKEY POINTS: " + "; ".join(kp["label"] for kp in q["key_points"]) + f"\nANSWER: {answer or '(no answer)'}",
        EVAL_SCHEMA,
        max_tokens=1200,
        effort="low",
    )
    labels = {kp["label"] for kp in q["key_points"]}
    return {
        "score": _clamp(data.get("score")),
        "covered": [c for c in data.get("covered", []) if c in labels],
        "missing": [m for m in data.get("missing", []) if m in labels],
        "feedback": str(data.get("feedback", ""))[:600],
        "follow_up": str(data.get("follow_up", ""))[:400],
        "mode": "ai",
    }


def _pick(bank: list[dict], asked: set[str], level: int, concept: str | None = None, avoid: set[str] | None = None, prefer: list[str] | None = None) -> dict | None:
    pool = [q for q in bank if q["id"] not in asked]
    if concept:
        same = [q for q in pool if q["concept"] == concept]
        easier = sorted([q for q in same if q["level"] <= level], key=lambda q: -q["level"])
        return easier[0] if easier else (same[0] if same else None)
    fresh = [q for q in pool if q["concept"] not in (avoid or set())] or pool
    if prefer:
        hit = [q for q in fresh if q["concept"] in prefer]
        fresh = hit or fresh
    return min(fresh, key=lambda q: (abs(q["level"] - level), q["id"])) if fresh else None


def _public_q(q: dict, n: int, total: int, follow_up: bool = False) -> dict:
    return {"id": q["id"], "concept": q["concept"], "level": q["level"], "kind": q.get("kind", "concept"), "question": q["question"], "number": n, "total": total, "follow_up": follow_up}


def start(db: Session, user_id: str, category: str, difficulty: str, duration: int, ctx: LearnerContext, llm: MentorLLM | None) -> tuple[InterviewSession, dict]:
    if category not in BANK:
        raise ValueError("This interview category isn't available yet.")
    total = QUESTIONS_FOR.get(duration, 5)
    level = START_LEVEL.get(difficulty, 2)
    # Personalise the opening: probe a concept the learner struggles with, if the bank has one.
    weak = [s["concept"].split()[0] for s in ctx.struggles]
    prefer = [q["concept"] for q in BANK[category] if any(w.lower() in q["concept"].lower() for w in weak)]
    q = _pick(BANK[category], set(), level, prefer=prefer)
    sess = InterviewSession(user_id=user_id, category=category, difficulty=difficulty, duration_min=duration, mode="ai" if llm else "rubric", state={"level": level, "asked": [q["id"]], "total": total, "current": q["id"], "custom": {}})
    db.add(sess)
    db.flush()
    db.add(InterviewTurn(interview_id=sess.id, idx=1, question=_public_q(q, 1, total)))
    db.commit()
    return sess, _public_q(q, 1, total)


def _question(sess: InterviewSession, qid: str) -> dict:
    custom = (sess.state or {}).get("custom", {})
    if qid in custom:
        return custom[qid]
    return next(q for q in BANK[sess.category] if q["id"] == qid)


def answer(db: Session, sess: InterviewSession, text: str, llm: MentorLLM | None) -> dict:
    st = dict(sess.state)
    turn = db.scalar(select(InterviewTurn).where(InterviewTurn.interview_id == sess.id).order_by(InterviewTurn.idx.desc()))
    if turn is None or turn.answer is not None:
        raise ValueError("No open question.")
    q = _question(sess, st["current"])
    ev = None
    if llm:
        try:
            ev = ai_score(llm, text, q, sess.category)
        except (LLMUnavailable, ValueError) as e:
            log.warning("AI interview scoring unavailable: %s", e)
    ev = ev or rubric_score(text, q)
    turn.answer = text[:4000]
    turn.evaluation = ev
    n = turn.idx
    done = n >= st["total"]
    nxt = None
    if not done:
        asked = set(st["asked"])
        level = st["level"]
        follow = False
        if ev["score"] < 50:
            # Find the gap: easier question on the same concept (or the model's probing follow-up).
            if ev.get("follow_up"):
                fid = f"{q['id']}-fu{n}"
                st["custom"][fid] = {**q, "id": fid, "question": ev["follow_up"], "level": max(1, q["level"] - 1)}
                cand = st["custom"][fid]
            else:
                cand = _pick(BANK[sess.category], asked, max(1, q["level"] - 1), concept=q["concept"])
            follow = cand is not None
            level = max(1, level - 1)
        else:
            if ev["score"] >= 80:
                level = min(3, level + 1)
            cand = None
        if cand is None:
            recent = {(_question(sess, a) if a in st["custom"] else next((x for x in BANK[sess.category] if x["id"] == a), {})).get("concept") for a in st["asked"][-2:]}
            cand = _pick(BANK[sess.category], asked, level, avoid=recent)
        if cand is None:
            done = True
        else:
            st["asked"].append(cand["id"])
            st["current"] = cand["id"]
            st["level"] = level
            nxt = _public_q(cand, n + 1, st["total"], follow_up=follow)
            db.add(InterviewTurn(interview_id=sess.id, idx=n + 1, question=nxt))
    sess.state = st
    db.commit()
    return {"evaluation": ev, "next_question": nxt, "done": done}


CONCEPT_PRACTICE = {
    "Joins": ("joins", "LEFT JOIN"), "Aggregation": ("aggregations", "GROUP BY"), "Subqueries": ("subqueries", "Scalar subquery"),
    "Window functions": ("window", "ROW_NUMBER"), "Filtering": ("filtering", "WHERE"), "NULL handling": ("filtering", "IS NULL"),
}


def finish(db: Session, sess: InterviewSession, ctx_struggles: list[dict]) -> dict:
    existing = db.get(InterviewReport, sess.id)
    if existing:
        return existing.report
    turns = [t for t in db.scalars(select(InterviewTurn).where(InterviewTurn.interview_id == sess.id).order_by(InterviewTurn.idx)) if t.answer is not None]
    if not turns:
        sess.status, sess.ended_at = "completed", datetime.now(timezone.utc)
        db.commit()
        return {"overall": 0, "answered": 0, "summary": "The interview ended before any question was answered."}
    scores = [t.evaluation["score"] for t in turns]
    by_kind: dict[str, list[int]] = {}
    by_concept: dict[str, list[int]] = {}
    for t in turns:
        by_kind.setdefault(t.question.get("kind", "concept"), []).append(t.evaluation["score"])
        by_concept.setdefault(t.question["concept"], []).append(t.evaluation["score"])
    avg = lambda xs: round(sum(xs) / len(xs)) if xs else None  # noqa: E731
    weighted = round(sum(t.evaluation["score"] * t.question["level"] for t in turns) / sum(t.question["level"] for t in turns))
    words = [len((t.answer or "").split()) for t in turns]
    sentences = [len(re.findall(r"[.!?]", t.answer or "")) for t in turns]
    clarity = round(100 * sum(1 for w, s in zip(words, sentences) if 25 <= w <= 220 and s >= 2) / len(turns))
    technical = avg(by_kind.get("concept", []) + by_kind.get("debugging", [])) or avg(scores)
    problem = avg(by_kind.get("practical", []) + by_kind.get("case", []) + by_kind.get("debugging", [])) or avg(scores)
    conceptual = avg([avg(v) for v in by_concept.values()])
    revise = [c for c, v in by_concept.items() if avg(v) < 60]
    strong = [c for c, v in by_concept.items() if avg(v) >= 60]
    best = max(strong, key=lambda c: avg(by_concept[c])) if strong else None
    practice = []
    for c in revise:
        if c in CONCEPT_PRACTICE:
            pid, concept = CONCEPT_PRACTICE[c]
            ch = next(iter(curriculum.challenges_for_concept(concept)), None)
            practice.append({"label": f"{curriculum.path_title(pid)}: “{ch['title']}”" if ch else f"{curriculum.path_title(pid)} path", "href": f"/practice/{ch['id']}" if ch else "/practice", "why": f"Your {c} answers averaged {avg(by_concept[c])}/100."})
    if sess.category == "data-analyst" or any(c in ("Business case", "Metrics", "Segmentation") for c in revise):
        practice.append({"label": "Mission: Save a Struggling E-commerce Business", "href": "/missions/ecommerce-revenue", "why": "Practise turning data into a business recommendation end to end."})
    areas = sorted({m for t in turns for m in t.evaluation.get("missing", [])})[:6]
    report = {
        "overall": weighted,
        "answered": len(turns),
        "scores": {"technical_knowledge": technical, "problem_solving": problem, "communication_clarity": clarity, "conceptual_understanding": conceptual},
        "answered_well": [t.question["question"] for t in turns if t.evaluation["score"] >= 70],
        "concepts_to_revise": revise,
        "areas_of_improvement": areas,
        "recommended_practice": practice,
        "turns": [{"question": t.question["question"], "concept": t.question["concept"], "level": t.question["level"], "answer": t.answer, **{k: t.evaluation.get(k) for k in ("score", "covered", "missing", "feedback")}} for t in turns],
        "mode": sess.mode if all(t.evaluation.get("mode") == sess.mode for t in turns) else "rubric",
        "summary": (
            f"You answered {len(turns)} question(s) with a level-weighted score of {weighted}/100. "
            + (f"Strongest on {best}. " if best else "")
            + (f"Revise {', '.join(revise)} next." if revise else "No concept fell below 60, so try a harder difficulty next time.")
        ),
        "note": "Scores are practice feedback from SkillSprint, not a hiring assessment.",
    }
    db.add(InterviewReport(interview_id=sess.id, user_id=sess.user_id, overall=weighted, report=report))
    sess.status, sess.ended_at = "completed", datetime.now(timezone.utc)
    # Completing a real interview (3+ answers) earns a small fixed reward, once per interview.
    if len(turns) >= 3:
        rewards.grant(db, sess.user_id, "interview", sess.id, f"Mock interview completed: {sess.category}", xp=60, wood=10, stone=6)
    prof = db.get(Profile, sess.user_id)
    if not (prof and prof.tracking_paused):
        db.add(LearningEvent(user_id=sess.user_id, type="interview_completed", payload={"title": f"{sess.category} interview", "score": weighted, "passed": weighted >= 70}))
    db.commit()
    return report


def categories() -> list[dict]:
    return CATEGORIES
