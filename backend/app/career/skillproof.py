"""SkillProof Service: an evidence-based skill passport.

Verification tiers are deliberately conservative and transparent:

* practised       the learner has attempted relevant activities
* demonstrated    they passed defined assessments (sustained challenge accuracy, a mock interview
                  at 70+, or solved battle problems)
* project_proven  they completed an evaluated real-world mission or project

These are SkillSprint assessments, not external certifications, and the profile says so.
"""

from __future__ import annotations

import re
import secrets

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..learner.context import LearnerContext, build_context
from ..models import Profile, User
from ..models_ecosystem import Mission, SkillProofProfile, Team, TeamMember, TeamSubmission

DISCLAIMER = "SkillProof shows evidence from activities completed and assessed on SkillSprint. It is not a formal or external certification."
SECTIONS = ["skills", "projects", "missions", "challenges", "interviews", "battles"]
TIER_ORDER = ["none", "practised", "demonstrated", "project_proven"]


def _slug(name: str) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:20] or "learner"
    return f"{base}-{secrets.token_hex(2)}"


def get_profile(db: Session, user: User) -> SkillProofProfile:
    sp = db.get(SkillProofProfile, user.id)
    if sp is None:
        sp = SkillProofProfile(user_id=user.id, handle=_slug(user.display_name), headline="", bio="", visibility="private", sections={s: True for s in SECTIONS})
        db.add(sp)
        db.commit()
    return sp


def skill_levels(ctx: LearnerContext) -> list[dict]:
    s = ctx.summary
    attempts = s["attempts"]
    passed_missions = [m for m in ctx.missions if m["passed"]]
    sql_interviews = [i["overall"] for i in ctx.interviews if i["category"] == "sql"]
    da_interviews = [i["overall"] for i in ctx.interviews if i["category"] == "data-analyst"]
    battle_solves = sum(b["solved"] for b in ctx.battles)
    projects_passed = [p for p in ctx.projects if p["passed"]]

    v_unique, v_acc, v_attempts = s.get("verified_unique", 0), s.get("verified_accuracy_pct", 0), s.get("verified_attempts", 0)
    self_reported = max(0, s["challenges_completed"] - v_unique)
    sql_evidence, sql_tier = [], "none"
    if attempts or ctx.missions or s["challenges_completed"]:
        sql_tier = "practised"
        if v_unique:
            sql_evidence.append(f"{v_unique} challenge(s) verified by the server ({v_acc}% accuracy on {v_attempts} graded attempts)")
        if self_reported:
            sql_evidence.append(f"{self_reported} more self-reported (not verified)")
    demo_reasons = []
    # Only server-graded attempts can demonstrate a skill; self-reported counts never can.
    if v_unique >= 8 and v_acc >= 70:
        demo_reasons.append(f"{v_unique} distinct challenges verified at {v_acc}% accuracy")
    if sql_interviews and max(sql_interviews) >= 70:
        demo_reasons.append(f"SQL mock interview {max(sql_interviews)}/100")
    if battle_solves >= 2:
        demo_reasons.append(f"{battle_solves} problems solved in live battles")
    if demo_reasons:
        sql_tier = "demonstrated"
        sql_evidence += demo_reasons
    # Guided projects are still graded in the browser, so only server-evaluated missions prove a project.
    if passed_missions:
        sql_tier = "project_proven"
        sql_evidence.append(f"{len(passed_missions)} real-world mission(s) passed (server-graded)")
    if projects_passed:
        sql_evidence.append(f"{len(projects_passed)} guided project(s) passed (self-reported)")
    # The level uses server-graded evidence only (verified challenges, missions, interviews).
    total_challenges = max(1, sum(p["total"] for p in ctx.paths))
    sql_level = round(100 * (0.4 * min(1, v_unique / total_challenges) + 0.2 * (v_acc / 100 if v_attempts else 0) + 0.25 * min(1, len(passed_missions) / 3) + 0.15 * (max(sql_interviews, default=0) / 100)))

    da_tier, da_evidence = "none", []
    if ctx.missions:
        da_tier = "practised"
        da_evidence.append(f"{len(ctx.missions)} business mission(s) attempted")
    if da_interviews and max(da_interviews) >= 70:
        da_tier = "demonstrated"
        da_evidence.append(f"Data Analyst mock interview {max(da_interviews)}/100")
    if len(passed_missions) >= 2:
        da_tier = "project_proven"
        da_evidence.append(f"{len(passed_missions)} analytics missions passed")
    da_level = round(100 * (0.6 * min(1, len(passed_missions) / 4) + 0.4 * (max(da_interviews, default=0) / 100)))

    return [
        {"id": "sql", "name": "SQL", "available": True, "level": sql_level, "tier": sql_tier, "evidence": sql_evidence},
        {"id": "data-analytics", "name": "Data Analytics", "available": True, "level": da_level, "tier": da_tier, "evidence": da_evidence},
        {"id": "python", "name": "Python", "available": False, "level": 0, "tier": "none", "evidence": ["Module coming soon"]},
        {"id": "ai-engineering", "name": "AI Engineering", "available": False, "level": 0, "tier": "none", "evidence": ["Module coming soon"]},
    ]


def projects(db: Session, ctx: LearnerContext, user_id: str) -> list[dict]:
    out = []
    for m in ctx.missions:
        if not m["passed"]:
            continue
        row = db.get(Mission, m["id"])
        data = row.data if row else {}
        out.append({
            "id": m["id"],
            "kind": "mission",
            "title": m["title"],
            "business_problem": data.get("scenario", ""),
            "skills_used": m.get("concepts") or data.get("required_concepts", []),
            "description": "; ".join(data.get("objectives", [])),
            "contribution": "Individual mission: all queries and analysis by the learner.",
            "evaluation": f"Scored {m['score']}/100 with {m['correctness']}% of queries objectively correct.",
            "completed_at": m["at"],
        })
    for tm, team, ts in db.execute(
        select(TeamMember, Team, TeamSubmission).join(Team, Team.id == TeamMember.team_id).join(TeamSubmission, TeamSubmission.team_id == Team.id).where(TeamMember.user_id == user_id)
    ):
        mine = ts.evaluation.get("members", {}).get(user_id, {})
        if not mine.get("contributed"):
            continue  # only work the learner actually contributed to appears on their profile
        out.append({
            "id": f"team-{team.id}",
            "kind": "team",
            "title": ts.evaluation.get("challenge_title", "Team challenge"),
            "business_problem": ts.evaluation.get("problem", ""),
            "skills_used": mine.get("skills", []),
            "description": f"Team “{team.name}”",
            "contribution": f"Role: {mine.get('role_title', tm.role)}. {mine.get('summary', '')}".strip(),
            "evaluation": f"Team score {ts.score}/100; own part {mine.get('score', 0)}/100.",
            "completed_at": ts.created_at.isoformat(),
        })
    return out


def passport(db: Session, user: User, ctx: LearnerContext | None = None) -> dict:
    ctx = ctx or build_context(db, user)
    s = ctx.summary
    milestones = [f"Completed the {p['title']} path" for p in ctx.paths if p["pct"] >= 1]
    return {
        "skills": skill_levels(ctx),
        "projects": projects(db, ctx, user.id),
        "missions": [{k: m[k] for k in ("id", "title", "score", "passed", "at")} for m in ctx.missions],
        "challenges": {"solved": s["challenges_completed"], "verified": s.get("verified_unique", 0), "accuracy_pct": s.get("verified_accuracy_pct", 0), "paths_completed": len(milestones), "milestones": milestones},
        "interviews": [{k: i[k] for k in ("category", "difficulty", "overall", "at")} for i in ctx.interviews[-5:]],
        "battles": [{k: b[k] for k in ("title", "rank", "score", "solved", "participants")} for b in ctx.battles],
        "disclaimer": DISCLAIMER,
    }


def public_view(db: Session, sp: SkillProofProfile, user: User) -> dict:
    """Only owner-approved sections. Never email, ids, dates of birth or private learning history."""
    full = passport(db, user)
    prof = db.get(Profile, user.id)
    sections = sp.sections or {}
    out = {
        "handle": sp.handle,
        "display_name": user.display_name,
        "avatar": (prof.avatar if prof else None),
        "headline": sp.headline,
        "bio": sp.bio,
        "selected_skills": (prof.skills if prof else None) or ["sql"],
        "disclaimer": DISCLAIMER,
    }
    for key in SECTIONS:
        if sections.get(key, True):
            out[key] = full[key]
    if "missions" in out:
        out["missions"] = [m for m in out["missions"] if m["passed"]]  # attempts that didn't pass stay private
    return out
