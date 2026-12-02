"""Team Challenge Service.

Teams work on one challenge; every role has its own deliverable, written only by the member who
holds that role. Evaluation scores each part separately and records who contributed what, so
credit (and rewards) follow the work: members who didn't submit their part get no team reward and
the project doesn't appear on their SkillProof. Workspaces are visible only to members.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import rewards
from ..evaluation import insight_coverage
from ..models import User
from ..models_ecosystem import Team, TeamMember, TeamSubmission, UserBlock
from ..sandbox.runner import SqlError, compare, expected_result, run_sql

K = lambda i, label, *groups: {"id": i, "label": label, "keywords": [list(g) for g in groups]}  # noqa: E731

CHALLENGES: dict[str, dict] = {
    "bi-solution": {
        "id": "bi-solution",
        "title": "Build a Business Intelligence Solution",
        "difficulty": "Intermediate",
        "problem": "ShopKart wants to understand customer purchasing behaviour before planning next year's marketing budget.",
        "brief": "Combine data extraction, processing, a dashboard design and business insights into one recommendation for the leadership team.",
        "rewards": {"xp": 300, "wood": 50, "stone": 40, "gold": 25},
        "roles": [
            {"id": "sql", "title": "SQL & data extraction", "kind": "sql", "skills": ["SQL", "Joins", "Aggregation"],
             "task": "Write one query returning each customer channel with its number of customers who placed a delivered order and their total delivered revenue (rounded to 2 decimals), highest revenue first. Columns: channel, buyers, revenue.",
             "reference_sql": "SELECT c.channel, COUNT(DISTINCT o.customer_id) AS buyers, ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue FROM customers c JOIN orders o ON o.customer_id = c.customer_id JOIN order_items oi ON oi.order_id = o.order_id WHERE o.status = 'delivered' GROUP BY c.channel ORDER BY revenue DESC",
             "ordered": True},
            {"id": "processing", "title": "Python & data processing", "kind": "text", "skills": ["Data cleaning", "Pandas planning"],
             "task": "Describe how you'd load the extracted data in Python, clean it and compute revenue per buyer by channel. Name the steps and checks.",
             "insights": [K("load", "Loads the data (e.g. pandas read)", ("pandas", "read_csv", "read_sql", "load", "dataframe")), K("clean", "Cleans: nulls, duplicates, types", ("null", "missing", "duplicate", "dtype", "type", "clean")), K("metric", "Computes revenue per buyer", ("per buyer", "divide", "revenue /", "average", "mean")), K("check", "Validates totals against SQL", ("check", "validate", "compare", "reconcile", "assert"))]},
            {"id": "dashboard", "title": "Dashboard & visualisation", "kind": "text", "skills": ["Dashboard design", "Data visualisation"],
             "task": "Design the dashboard: list the KPIs, the chart for each and why, and the filters leadership needs.",
             "insights": [K("kpi", "Defines KPIs (revenue, buyers, AOV)", ("kpi", "revenue", "buyers", "aov", "order value")), K("chart", "Matches charts to questions", ("bar", "line", "trend", "chart")), K("filter", "Adds useful filters", ("filter", "channel", "month", "date", "segment")), K("why", "Explains why each view matters", ("because", "so that", "helps", "why"))]},
            {"id": "insights", "title": "Business insights & presentation", "kind": "text", "skills": ["Business reasoning", "Storytelling"],
             "task": "Write the three-sentence story for leadership: what the data shows about channels and what to do with the budget.",
             "insights": [K("referral", "Referral buyers are fewer but loyal", ("referral",), ("loyal", "retain", "fewer", "small", "churn")), K("paid", "Paid acquisition quality concerns", ("paid",), ("churn", "cost", "quality", "budget", "reduce")), K("action", "A clear budget recommendation", ("recommend", "should", "shift", "invest", "reallocate", "increase"))]},
        ],
    },
    "checkout-rescue": {
        "id": "checkout-rescue",
        "title": "Rescue the Checkout",
        "difficulty": "Intermediate",
        "problem": "Wallet payments started failing in November and orders are being abandoned.",
        "brief": "Quantify the problem, analyse its impact and propose a fix plan the payments team can act on this week.",
        "rewards": {"xp": 240, "wood": 40, "stone": 30, "gold": 20},
        "roles": [
            {"id": "sql", "title": "SQL & data extraction", "kind": "sql", "skills": ["SQL", "CASE", "Date filtering"],
             "task": "Return each payment method with its failure rate (percentage, 1 decimal) since 2025-11-01, highest first. Columns: method, failure_rate_pct.",
             "reference_sql": "SELECT method, ROUND(100.0 * SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) / COUNT(*), 1) AS failure_rate_pct FROM payments WHERE paid_at >= '2025-11-01' GROUP BY method ORDER BY failure_rate_pct DESC",
             "ordered": True},
            {"id": "analysis", "title": "Impact analysis", "kind": "text", "skills": ["Analysis", "Estimation"],
             "task": "Explain the business impact: which customers are affected, how orders and revenue suffer, and what else you'd check.",
             "insights": [K("wallet", "Wallet users are hit hardest", ("wallet",)), K("abandon", "Failures lead to cancelled/abandoned orders", ("cancel", "abandon", "lost order", "drop")), K("timeout", "Gateway timeouts are the cause", ("timeout", "gateway"))]},
            {"id": "plan", "title": "Fix plan & presentation", "kind": "text", "skills": ["Stakeholder communication", "Prioritisation"],
             "task": "Write the action plan for the payments team with owners, priorities and how you'll measure success.",
             "insights": [K("provider", "Escalate with the wallet provider", ("provider", "escalate", "vendor", "gateway")), K("fallback", "Offer UPI/card fallback or retries", ("fallback", "upi", "card", "retry")), K("measure", "Defines a success metric", ("measure", "metric", "monitor", "track", "failure rate"))]},
        ],
    },
}

MAX_TEAMS_PER_USER = 6


def _code() -> str:
    return secrets.token_urlsafe(6).replace("-", "x").replace("_", "y")[:8].upper()


def member(db: Session, team_id: str, user_id: str) -> TeamMember | None:
    return db.scalar(select(TeamMember).where(TeamMember.team_id == team_id, TeamMember.user_id == user_id))


def blocked_between(db: Session, a: str, b: str) -> bool:
    return bool(db.scalar(select(UserBlock.id).where(((UserBlock.blocker_id == a) & (UserBlock.blocked_id == b)) | ((UserBlock.blocker_id == b) & (UserBlock.blocked_id == a)))))


def create(db: Session, user: User, challenge_id: str, name: str, description: str, emblem: str) -> Team:
    if challenge_id not in CHALLENGES:
        raise ValueError("Unknown challenge")
    count = len(list(db.scalars(select(TeamMember.id).where(TeamMember.user_id == user.id))))
    if count >= MAX_TEAMS_PER_USER:
        raise ValueError("You're in the maximum number of teams. Leave one first.")
    team = Team(name=name.strip()[:60], description=description.strip()[:280], emblem=emblem, challenge_id=challenge_id, owner_id=user.id, invite_code=_code())
    db.add(team)
    db.flush()
    db.add(TeamMember(team_id=team.id, user_id=user.id, role=CHALLENGES[challenge_id]["roles"][0]["id"]))
    db.commit()
    return team


def join(db: Session, user: User, code: str) -> Team:
    team = db.scalar(select(Team).where(Team.invite_code == code.strip().upper()))
    if team is None:
        raise LookupError("That invite code doesn't match any team.")
    if member(db, team.id, user.id):
        return team
    if team.status != "forming":
        raise ValueError("This team has already submitted its work.")
    members = list(db.scalars(select(TeamMember).where(TeamMember.team_id == team.id)))
    if len(members) >= len(CHALLENGES[team.challenge_id]["roles"]):
        raise ValueError("This team is full.")
    if any(blocked_between(db, user.id, m.user_id) for m in members):
        raise ValueError("You can't join this team.")  # don't reveal who blocked whom
    taken = {m.role for m in members}
    free = next((r["id"] for r in CHALLENGES[team.challenge_id]["roles"] if r["id"] not in taken), None)
    db.add(TeamMember(team_id=team.id, user_id=user.id, role=free))
    db.commit()
    return team


def set_role(db: Session, team: Team, actor: User, target_user_id: str, role: str) -> None:
    roles = {r["id"] for r in CHALLENGES[team.challenge_id]["roles"]}
    if role not in roles:
        raise ValueError("Unknown role")
    if actor.id != team.owner_id and actor.id != target_user_id:
        raise PermissionError("Only the team owner can assign other members' roles.")
    tm = member(db, team.id, target_user_id)
    if tm is None:
        raise LookupError("Not a member")
    holder = db.scalar(select(TeamMember).where(TeamMember.team_id == team.id, TeamMember.role == role))
    if holder and holder.user_id != target_user_id:
        if holder.work_submitted_at:
            raise ValueError("That role's work is already submitted by another member.")
        holder.role = tm.role  # swap
    tm.role = role
    tm.work, tm.work_submitted_at = {}, None
    db.commit()


def _role(team: Team, role_id: str | None) -> dict | None:
    return next((r for r in CHALLENGES[team.challenge_id]["roles"] if r["id"] == role_id), None)


def evaluate_part(role: dict, work: dict) -> dict:
    if role["kind"] == "sql":
        sql = (work.get("sql") or "").strip()
        if not sql:
            return {"score": 0, "message": "No query yet."}
        try:
            ok, msg = compare(run_sql(sql), expected_result(role["reference_sql"]), role.get("ordered", False))
        except SqlError as e:
            return {"score": 0, "message": str(e)}
        return {"score": 100 if ok else 25, "message": msg}
    text = (work.get("text") or "").strip()
    covered, missing = insight_coverage(text, role["insights"])
    score = round(100 * len(covered) / len(role["insights"]))
    if len(text.split()) < 30:
        score = min(score, 50)
    return {"score": score, "message": ("Covers: " + "; ".join(i["label"] for i in covered) + ". " if covered else "") + ("Missing: " + "; ".join(i["label"] for i in missing) if missing else "All key points covered.")}


def save_work(db: Session, team: Team, user: User, work: dict, submit: bool) -> dict:
    tm = member(db, team.id, user.id)
    if tm is None:
        raise PermissionError("Not a member")
    if team.status != "forming":
        raise ValueError("The team has already submitted.")
    role = _role(team, tm.role)
    if role is None:
        raise ValueError("Pick a role first.")
    clean = {"sql": (work.get("sql") or "")[:5000]} if role["kind"] == "sql" else {"text": (work.get("text") or "")[:5000]}
    tm.work = clean
    check = evaluate_part(role, clean)
    if submit:
        tm.work_submitted_at = datetime.now(timezone.utc)
    db.commit()
    return {"check": check, "submitted": tm.work_submitted_at is not None}


def final_submit(db: Session, team: Team, user: User, summary: str) -> TeamSubmission:
    if user.id != team.owner_id:
        raise PermissionError("Only the team owner submits the final deliverable.")
    if team.status != "forming":
        raise ValueError("Already submitted.")
    ch = CHALLENGES[team.challenge_id]
    members = list(db.scalars(select(TeamMember).where(TeamMember.team_id == team.id)))
    parts, per_member = [], {}
    for r in ch["roles"]:
        tm = next((m for m in members if m.role == r["id"]), None)
        submitted = bool(tm and tm.work_submitted_at)
        res = evaluate_part(r, tm.work if tm else {}) if submitted else {"score": 0, "message": "Not submitted."}
        parts.append({"role": r["id"], "title": r["title"], "submitted": submitted, **res})
        if tm:
            names = db.get(User, tm.user_id)
            per_member[tm.user_id] = {"role": r["id"], "role_title": r["title"], "contributed": submitted, "score": res["score"], "skills": r["skills"], "display_name": names.display_name if names else "", "summary": res["message"] if submitted else ""}
    if sum(1 for p in parts if p["submitted"]) < 2:
        raise ValueError("At least two roles need submitted work before the team can submit.")
    sql_parts = [p["score"] for p in parts if next(r for r in ch["roles"] if r["id"] == p["role"])["kind"] == "sql" and p["submitted"]]
    text_parts = [p["score"] for p in parts if next(r for r in ch["roles"] if r["id"] == p["role"])["kind"] == "text" and p["submitted"]]
    technical = round(sum(sql_parts) / len(sql_parts)) if sql_parts else 0
    completion = round(100 * sum(1 for p in parts if p["submitted"]) / len(parts))
    contributors = sum(1 for m in per_member.values() if m["contributed"])
    collaboration = round(100 * contributors / max(1, len(members)) * (0.5 + 0.5 * min(1, len(members) / len(parts))))
    reasoning = round(sum(text_parts) / len(text_parts)) if text_parts else 0
    final_words = len(summary.split())
    final = min(100, 40 + final_words) if final_words >= 20 else final_words * 2
    score = round(0.3 * technical + 0.2 * completion + 0.15 * collaboration + 0.15 * final + 0.2 * reasoning)
    # Rewards use objective parts only (graded SQL, roles completed, members who contributed).
    # Written parts are keyword-scored without an AI model, so they inform the report but can't be
    # padded with keywords to earn more.
    objective = round(0.5 * technical + 0.3 * completion + 0.2 * collaboration)
    evaluation = {
        "challenge_title": ch["title"],
        "problem": ch["problem"],
        "scores": {"technical_quality": technical, "completion": completion, "collaboration": collaboration, "final_deliverable": final, "business_reasoning": reasoning},
        "parts": parts,
        "members": per_member,
        "feedback_mode": "rubric",
        "reward_basis": objective,
        "note": "Each member is credited only for the role they submitted. Team rewards go to contributing members, are separate from individual rewards, and are based only on the objective parts of the score (graded SQL, roles completed, contribution).",
    }
    sub = TeamSubmission(team_id=team.id, submitted_by=user.id, summary=summary[:4000], evaluation=evaluation, score=score)
    db.add(sub)
    team.status = "submitted"
    db.flush()
    base = ch["rewards"]
    for uid, m in per_member.items():
        if m["contributed"]:
            rewards.grant(db, uid, "team", team.id, f"Team challenge: {ch['title']}", **rewards.scaled(base, objective / 100))
    db.commit()
    return sub


def view(db: Session, team: Team, viewer_id: str) -> dict:
    ch = CHALLENGES[team.challenge_id]
    members = list(db.scalars(select(TeamMember).where(TeamMember.team_id == team.id).order_by(TeamMember.joined_at)))
    from ..models import Profile

    out_members = []
    for m in members:
        u = db.get(User, m.user_id)
        prof = db.get(Profile, m.user_id)
        role = _role(team, m.role)
        out_members.append({
            "member_id": m.id,  # opaque reference for roles, block and report; account ids never leave the server
            "display_name": u.display_name if u else "Learner",
            "avatar": prof.avatar if prof else None,
            "role": m.role,
            "role_title": role["title"] if role else None,
            "is_owner": m.user_id == team.owner_id,
            "is_you": m.user_id == viewer_id,
            "submitted": m.work_submitted_at is not None,
            "work": m.work if (m.user_id == viewer_id or m.work_submitted_at) else None,
        })
    sub = db.scalar(select(TeamSubmission).where(TeamSubmission.team_id == team.id))
    return {
        "id": team.id,
        "name": team.name,
        "description": team.description,
        "emblem": team.emblem,
        "status": team.status,
        "invite_code": team.invite_code if viewer_id == team.owner_id else None,
        "challenge": {k: ch[k] for k in ("id", "title", "difficulty", "problem", "brief", "rewards")} | {"roles": [{k: r[k] for k in ("id", "title", "kind", "skills", "task")} for r in ch["roles"]]},
        "members": out_members,
        "progress": round(100 * sum(1 for m in members if m.work_submitted_at) / len(ch["roles"])),
        "submission": {"score": sub.score, "evaluation": {k: v for k, v in sub.evaluation.items() if k != "members"} | {"members": [{"display_name": v["display_name"], "role_title": v["role_title"], "contributed": v["contributed"], "score": v["score"]} for v in sub.evaluation["members"].values()]}, "summary": sub.summary, "at": sub.created_at.isoformat()} if sub else None,
    }
