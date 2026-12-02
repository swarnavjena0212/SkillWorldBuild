"""AI Learning Twin: a structured, evolving learner profile built on the shared learner context.

It reads exactly the same context the AI Career Mentor uses (no second history), turns it into a
profile with plain-language insights, and every recommendation explains why. Insights are
deterministic sentences over real evidence, so nothing is invented; the learner can correct the
profile ("I already know this"), dismiss insights, pause tracking or delete their context.
"""

from __future__ import annotations

import hashlib

from ..career.skillproof import skill_levels
from .context import LearnerContext
from .recommendations import recommend


def _id(text: str) -> str:
    return hashlib.sha1(text.encode()).hexdigest()[:10]


def consistency(ctx: LearnerContext) -> dict:
    d = ctx.trend["active_days_last7"]
    label = "Very consistent" if d >= 6 else "Steady" if d >= 4 else "Occasional" if d >= 2 else "Inactive this week"
    return {"active_days_last7": d, "label": label, "focus_minutes_last7": ctx.focus_minutes_last7}


def interview_readiness(ctx: LearnerContext) -> dict:
    if not ctx.interviews:
        return {"label": "Not assessed yet", "score": None, "detail": "Take a mock interview to measure readiness."}
    recent = ctx.interviews[-3:]
    avg = round(sum(i["overall"] for i in recent) / len(recent))
    label = "Interview-ready" if avg >= 75 else "Getting there" if avg >= 55 else "Needs practice"
    return {"label": label, "score": avg, "detail": f"Average of your last {len(recent)} mock interview(s)."}


def insights(ctx: LearnerContext) -> list[dict]:
    out: list[str] = []
    strong = [s for s in ctx.strengths if s["correct"] >= 2][:2]
    if strong:
        out.append(f"You've developed a good understanding of {' and '.join(s['concept'] for s in strong)}: you get them right {round(100 * min(s['accuracy'] for s in strong))}%+ of the time.")
    for st in ctx.struggles[:2]:
        mistake = f" The check you miss most is “{st['common_mistakes'][0]}”." if st["common_mistakes"] else ""
        out.append(f"Your performance with {st['concept']} is still inconsistent ({st['correct']} of {st['attempts']} correct).{mistake} I recommend three targeted exercises before moving on.")
    shaky = [c for c in ctx.concepts if c["attempts"] >= 3 and 0.6 <= c["accuracy"] < 0.75][:1]
    for c in shaky:
        out.append(f"{c['concept']} is improving but not yet reliable ({round(100 * c['accuracy'])}% accuracy). One or two more attempts would lock it in.")
    t = ctx.trend
    if t["last7_attempts"] and t["prev7_attempts"] and abs(t["last7_accuracy_pct"] - t["prev7_accuracy_pct"]) >= 10:
        up = t["last7_accuracy_pct"] > t["prev7_accuracy_pct"]
        out.append(f"Your accuracy {'rose' if up else 'fell'} from {t['prev7_accuracy_pct']}% to {t['last7_accuracy_pct']}% week on week." + ("" if up else " Slowing down on harder topics usually helps."))
    passed = [m for m in ctx.missions if m["passed"]]
    if passed:
        out.append(f"You've completed {len(passed)} real-world mission(s), which is evidence you can apply SQL to business problems, not just exercises.")
    elif ctx.summary["challenges_completed"] >= 10 and not ctx.missions:
        out.append("You've solved plenty of challenges but haven't tried a real-world mission yet. A mission is the best next test of how well you apply what you know.")
    if ctx.interviews:
        last = ctx.interviews[-1]
        if last["revise"]:
            out.append(f"Your last {last['category']} mock interview flagged {', '.join(last['revise'])} for revision.")
    if ctx.goal:
        out.append(f"You're working towards: {ctx.goal['label']}. Your roadmap adapts as these insights change.")
    rows = [{"id": _id(s), "text": s} for s in out]
    return [r for r in rows if r["id"] not in set(ctx.dismissed_insights)]


def profile(ctx: LearnerContext) -> dict:
    return {
        "skills": skill_levels(ctx),
        "strengths": ctx.strengths[:6],
        "gaps": ctx.struggles[:6],
        "self_reported_known": ctx.known_concepts,
        "consistency": consistency(ctx),
        "challenge_performance": {**ctx.summary, "trend": ctx.trend},
        "project_experience": {"missions_passed": sum(1 for m in ctx.missions if m["passed"]), "missions_attempted": len(ctx.missions), "projects": ctx.projects, "battles": len(ctx.battles)},
        "interview_readiness": interview_readiness(ctx),
        "goal": ctx.goal,
        "insights": insights(ctx),
        "recommendations": [r.to_dict() for r in recommend(ctx, limit=8)],
        "frequent_mistakes": ctx.frequent_mistakes,
        "recent": ctx.recent,
        "tracking_paused": ctx.tracking_paused,
    }
