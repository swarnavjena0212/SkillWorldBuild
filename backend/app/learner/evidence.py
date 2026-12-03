"""Evidence the Learner Context Service reads beyond raw events: missions, interviews, battles,
career goal and the learner's own corrections. Everything is scoped to one user."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models_ecosystem import CareerRoadmap, Competition, CompetitionResult, InterviewReport, InterviewSession, LearnerProfile, MissionEvaluation, MissionSubmission, TeamMember, TeamSubmission

GOALS = {
    "data-analyst": "Become a Data Analyst",
    "ai-engineer": "Become an AI Engineer",
    "full-stack": "Become a Full-Stack Developer",
    "product-manager": "Become a Product Manager",
    "business-analytics": "Improve Business Analytics skills",
}


def _aware(d: datetime | None) -> datetime | None:
    if d is None:
        return None
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def gather(db: Session, user_id: str, now: datetime) -> dict:
    best: dict[str, MissionEvaluation] = {}
    for ev in db.scalars(select(MissionEvaluation).where(MissionEvaluation.user_id == user_id).order_by(MissionEvaluation.created_at)):
        if ev.mission_id not in best or ev.overall >= best[ev.mission_id].overall:
            best[ev.mission_id] = ev
    missions = [
        {
            "id": ev.mission_id,
            "title": ev.report.get("title") or ev.mission_id,
            "concepts": ev.report.get("concepts", []),
            "score": ev.overall,
            "passed": ev.passed,
            "correctness": ev.report["scores"]["correctness"],
            "at": ev.created_at.isoformat(),
        }
        for ev in best.values()
    ]
    interviews = []
    for rep, sess in db.execute(select(InterviewReport, InterviewSession).join(InterviewSession, InterviewSession.id == InterviewReport.interview_id).where(InterviewReport.user_id == user_id).order_by(InterviewReport.created_at)):
        interviews.append({"id": sess.id, "category": sess.category, "difficulty": sess.difficulty, "overall": rep.overall, "revise": rep.report.get("concepts_to_revise", [])[:4], "at": rep.created_at.isoformat()})
    battles = [
        {"id": c.id, "title": c.title, "rank": r.rank, "score": r.score, "solved": r.solved, "participants": r.detail.get("participants")}
        for r, c in db.execute(select(CompetitionResult, Competition).join(Competition, Competition.id == CompetitionResult.competition_id).where(CompetitionResult.user_id == user_id))
    ]
    roadmap = db.get(CareerRoadmap, user_id)
    lp = db.get(LearnerProfile, user_id)
    corrections = (lp.corrections if lp else None) or {}
    week = now - timedelta(days=7)
    minutes = 0
    for sub in db.scalars(select(MissionSubmission).where(MissionSubmission.user_id == user_id, MissionSubmission.started_at >= week)):
        end = _aware(sub.submitted_at) or _aware(sub.updated_at)
        if end:
            minutes += min(90, max(0, int((end - _aware(sub.started_at)).total_seconds() // 60)))
    for sess in db.scalars(select(InterviewSession).where(InterviewSession.user_id == user_id, InterviewSession.started_at >= week)):
        end = _aware(sess.ended_at) or now
        minutes += min(sess.duration_min + 5, max(0, int((end - _aware(sess.started_at)).total_seconds() // 60)))
    # Team projects count only where this learner submitted their own part (credit follows work).
    team_projects = 0
    for ts in db.scalars(select(TeamSubmission).join(TeamMember, TeamMember.team_id == TeamSubmission.team_id).where(TeamMember.user_id == user_id)):
        if ((ts.evaluation or {}).get("members") or {}).get(user_id, {}).get("contributed"):
            team_projects += 1
    return {
        "team_projects": team_projects,
        "missions": missions,
        "interviews": interviews,
        "battles": battles,
        "goal": {"id": roadmap.goal_id, "label": GOALS.get(roadmap.goal_id, roadmap.goal_id), "experience": roadmap.experience} if roadmap else None,
        "known_concepts": list(corrections.get("known_concepts", [])),
        "dismissed_insights": list(corrections.get("dismissed_insights", [])),
        "focus_minutes_last7": minutes,
    }
