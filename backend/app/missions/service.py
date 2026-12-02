"""Mission Service: catalogue sync, execution, evaluation and generation."""

from __future__ import annotations

import logging
import random
import uuid
from datetime import datetime, timezone

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .. import rewards
from ..evaluation import written_feedback
from ..mentor.llm import LLMUnavailable, MentorLLM, structured
from ..models import LearningEvent, Profile
from ..models_ecosystem import Mission, MissionEvaluation, MissionSubmission
from ..sandbox.runner import SqlError, compare, expected_result, run_sql
from .catalog import MISSION_MAP, MISSIONS, TASK_BANK

log = logging.getLogger("skillsprint.missions")

PASS_CORRECTNESS = 60
WEIGHTS = {"correctness": 0.45, "efficiency": 0.10, "approach": 0.10, "business_reasoning": 0.15, "interpretation": 0.10, "recommendations": 0.10}


def sync_catalog(db: Session) -> None:
    for m in MISSIONS:
        row = db.get(Mission, m["mission_id"])
        if row is None:
            db.add(Mission(mission_id=m["mission_id"], source="catalog", skill_category=m["skill_category"], difficulty=m["difficulty"], title=m["title"], data=m))
        else:
            row.data, row.title, row.difficulty = m, m["title"], m["difficulty"]
    db.commit()


def visible_missions(db: Session, user_id: str) -> list[Mission]:
    return list(db.scalars(select(Mission).where(or_(Mission.owner_user_id.is_(None), Mission.owner_user_id == user_id)).order_by(Mission.created_at)))


def get_mission(db: Session, user_id: str, mission_id: str) -> Mission | None:
    m = db.get(Mission, mission_id)
    if m is None or (m.owner_user_id and m.owner_user_id != user_id):
        return None  # another user's generated mission is invisible
    return m


def public_mission(m: Mission) -> dict:
    """Mission as shown to learners: answer keys stay on the server."""
    d = m.data
    return {
        "mission_id": m.mission_id,
        "source": m.source,
        "title": d["title"],
        "skill_category": d["skill_category"],
        "difficulty": d["difficulty"],
        "estimated_minutes": d.get("estimated_minutes", 30),
        "company": d["company"],
        "role": d["role"],
        "scenario": d["scenario"],
        "business_context": d["business_context"],
        "objectives": d["objectives"],
        "required_concepts": d["required_concepts"],
        "dataset_reference": d["dataset_reference"],
        "expected_deliverables": d["expected_deliverables"],
        "rewards": d["rewards"],
        "evaluation_criteria": [
            {"id": k, "label": label, "weight": WEIGHTS[k], "objective": k in ("correctness", "efficiency", "approach")}
            for k, label in [("correctness", "Technical correctness"), ("efficiency", "Query efficiency"), ("approach", "Problem-solving approach"), ("business_reasoning", "Business reasoning"), ("interpretation", "Interpretation of results"), ("recommendations", "Quality of recommendations")]
        ],
        "tasks": [{"id": t["id"], "prompt": t["prompt"], "expected_columns": t["expected_columns"], "concepts": t["concepts"], "hint_count": len(t.get("hints", []))} for t in d["tasks"]],
        "next_mission": d.get("next_mission"),
    }


def current_submission(db: Session, user_id: str, mission_id: str, create: bool = False) -> MissionSubmission | None:
    sub = db.scalar(select(MissionSubmission).where(MissionSubmission.user_id == user_id, MissionSubmission.mission_id == mission_id, MissionSubmission.status == "in_progress"))
    if sub is None and create:
        sub = MissionSubmission(user_id=user_id, mission_id=mission_id, answers={})
        db.add(sub)
        db.flush()
    return sub


def _task(m: Mission, task_id: str) -> dict | None:
    return next((t for t in m.data["tasks"] if t["id"] == task_id), None)


def _tracking(db: Session, user_id: str) -> bool:
    p = db.get(Profile, user_id)
    return not (p and p.tracking_paused)


def check_task(task: dict, sql: str) -> dict:
    """Run the learner's SQL and compare with the answer key. Raises SqlError for invalid SQL."""
    result = run_sql(sql)
    ok, message = compare(result, expected_result(task["reference_sql"]), task.get("ordered", False))
    return {"result": result.to_dict(), "correct": ok, "message": message}


def run_task(db: Session, user_id: str, m: Mission, task_id: str, sql: str) -> dict:
    task = _task(m, task_id)
    if task is None:
        raise KeyError(task_id)
    sub = current_submission(db, user_id, m.mission_id, create=True)
    answers = dict(sub.answers or {})
    a = dict(answers.get(task_id, {}))
    a["sql"] = sql
    a["attempts"] = a.get("attempts", 0) + 1
    try:
        out = check_task(task, sql)
    except SqlError as e:
        answers[task_id] = a
        sub.answers = answers
        db.commit()
        return {"error": str(e), "correct": False, "attempts": a["attempts"]}
    a["correct"] = out["correct"]  # reflects the latest run; submission re-checks anyway
    answers[task_id] = a
    sub.answers = answers
    if _tracking(db, user_id):
        db.add(LearningEvent(user_id=user_id, type="mission_task_attempt", payload={"missionId": m.mission_id, "taskId": task_id, "concepts": task["concepts"], "correct": out["correct"], "title": m.title}))
    db.commit()
    return {**out, "attempts": a["attempts"]}


def next_hint(db: Session, user_id: str, m: Mission, task_id: str) -> dict:
    task = _task(m, task_id)
    if task is None:
        raise KeyError(task_id)
    sub = current_submission(db, user_id, m.mission_id, create=True)
    answers = dict(sub.answers or {})
    a = dict(answers.get(task_id, {}))
    hints = task.get("hints", [])
    used = min(a.get("hints_used", 0) + 1, len(hints))
    a["hints_used"] = used
    answers[task_id] = a
    sub.answers = answers
    db.commit()
    return {"hints": hints[:used], "remaining": len(hints) - used}


def save_progress(db: Session, user_id: str, m: Mission, answers: dict[str, str], findings: str) -> MissionSubmission:
    sub = current_submission(db, user_id, m.mission_id, create=True)
    merged = dict(sub.answers or {})
    for tid, sql in answers.items():
        if _task(m, tid) is not None:
            merged[tid] = {**merged.get(tid, {}), "sql": sql[:5000]}
    sub.answers = merged
    sub.findings = findings[:6000]
    db.commit()
    return sub


def evaluate(db: Session, user_id: str, m: Mission, findings: str, llm: MentorLLM | None) -> MissionEvaluation:
    sub = current_submission(db, user_id, m.mission_id, create=True)
    sub.findings = findings[:6000]
    answers = sub.answers or {}
    task_results, warnings_total, attempted = [], 0, 0
    hints = extra_attempts = 0
    for t in m.data["tasks"]:
        a = answers.get(t["id"], {})
        sql = (a.get("sql") or "").strip()
        hints += a.get("hints_used", 0)
        extra_attempts += max(0, a.get("attempts", 0) - 2)
        if not sql:
            task_results.append({"id": t["id"], "prompt": t["prompt"], "correct": False, "message": "Not attempted.", "warnings": []})
            continue
        attempted += 1
        try:
            out = check_task(t, sql)  # re-checked at submission: the stored flag isn't trusted
            warns = out["result"]["warnings"]
            task_results.append({"id": t["id"], "prompt": t["prompt"], "correct": out["correct"], "message": out["message"], "warnings": warns})
            warnings_total += len(warns)
        except SqlError as e:
            task_results.append({"id": t["id"], "prompt": t["prompt"], "correct": False, "message": f"The saved query doesn't run: {e}", "warnings": []})
    n = len(m.data["tasks"])
    correct = sum(1 for r in task_results if r["correct"])
    correctness = round(100 * correct / n)
    efficiency = max(40, 100 - 15 * warnings_total) if attempted else 0
    approach = max(30, 100 - 8 * hints - 5 * extra_attempts) if attempted else 0
    objective_summary = "\n".join(f"- {r['id']}: {'correct' if r['correct'] else 'incorrect'} ({r['message']})" for r in task_results)
    fb = written_feedback(llm, title=m.data["title"], scenario=m.data["scenario"], findings=findings, insights=m.data["expected_insights"], objective_summary=objective_summary)
    scores = {"correctness": correctness, "efficiency": efficiency, "approach": approach, "business_reasoning": fb["business_reasoning"], "interpretation": fb["interpretation"], "recommendations": fb["recommendations"]}
    overall = round(sum(scores[k] * w for k, w in WEIGHTS.items()))
    passed = correctness >= PASS_CORRECTNESS and bool(findings.strip())

    strengths = [f"Solved: {r['prompt'].split('.')[0]}." for r in task_results if r["correct"]][:3] + fb["strengths"]
    mistakes = [f"{r['prompt'].split('.')[0]}: {r['message']}" for r in task_results if not r["correct"]]
    improvements = list(fb["improvements"])
    if warnings_total:
        improvements.append("Query quality: " + " ".join(sorted({w for r in task_results for w in r["warnings"]})))
    if hints >= 3:
        improvements.append("You leaned on hints; try the next mission with at most one hint per task to build independence.")
    next_id = m.data.get("next_mission") or "ecommerce-revenue"
    next_m = MISSION_MAP.get(next_id)

    # Rewards: objective correctness only, once per mission per user, and only on a pass.
    reward = None
    if passed:
        g = rewards.grant(db, user_id, "mission", m.mission_id, f"Mission completed: {m.data['title']}", badge="mission-complete", **rewards.scaled(m.data["rewards"], correctness / 100))
        reward = rewards.to_dict(g) if g else None

    report = {
        "title": m.data["title"],
        "concepts": m.data.get("required_concepts", []),
        "overall": overall,
        "passed": passed,
        "scores": scores,
        "weights": WEIGHTS,
        "tasks": task_results,
        "strengths": strengths,
        "mistakes": mistakes,
        "missing_insights": fb["missing"],
        "improvements": improvements,
        "summary": fb["summary"],
        "feedback_mode": fb["mode"],
        "recommended_next": {"mission_id": next_id, "title": next_m["title"]} if next_m else None,
        "reward": reward,
        "reward_note": "Rewards come only from objective task correctness and are granted once per mission." if passed else f"Solve at least {PASS_CORRECTNESS}% of tasks and write your findings to complete the mission.",
    }
    ev = MissionEvaluation(submission_id=sub.id, user_id=user_id, mission_id=m.mission_id, overall=overall, passed=passed, feedback_mode=fb["mode"], report=report)
    db.add(ev)
    sub.status = "submitted"
    sub.submitted_at = datetime.now(timezone.utc)
    if _tracking(db, user_id):
        db.add(LearningEvent(user_id=user_id, type="mission_submitted", payload={"missionId": m.mission_id, "title": m.data["title"], "score": overall, "passed": passed, "correctness": correctness}))
    db.commit()
    return ev


# ---------------------------------------------------------------- generation

GEN_SCHEMA = {
    "type": "object",
    "properties": {
        "title": {"type": "string"},
        "company": {"type": "string"},
        "role": {"type": "string"},
        "scenario": {"type": "string"},
        "business_context": {"type": "string"},
        "objectives": {"type": "array", "items": {"type": "string"}},
        "tasks": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "prompt": {"type": "string"},
                    "expected_columns": {"type": "array", "items": {"type": "string"}},
                    "reference_sql": {"type": "string"},
                    "ordered": {"type": "boolean"},
                    "concepts": {"type": "array", "items": {"type": "string"}},
                    "hints": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["id", "prompt", "expected_columns", "reference_sql", "ordered", "concepts", "hints"],
                "additionalProperties": False,
            },
        },
        "expected_insights": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {"id": {"type": "string"}, "label": {"type": "string"}, "keywords": {"type": "array", "items": {"type": "array", "items": {"type": "string"}}}},
                "required": ["id", "label", "keywords"],
                "additionalProperties": False,
            },
        },
    },
    "required": ["title", "company", "role", "scenario", "business_context", "objectives", "tasks", "expected_insights"],
    "additionalProperties": False,
}

SCHEMA_DOC = (
    "customers(customer_id PK, name, city, signup_date TEXT 'YYYY-MM-DD', segment 'consumer'|'business', channel 'organic'|'paid'|'referral'); "
    "products(product_id PK, name, category, price, unit_cost); "
    "orders(order_id PK, customer_id FK, order_date TEXT, status 'delivered'|'cancelled'|'returned', discount_pct); "
    "order_items(order_item_id PK, order_id FK, product_id FK, quantity, unit_price); "
    "payments(payment_id PK, order_id FK, method 'card'|'upi'|'wallet'|'cod', status 'success'|'failed', amount, paid_at TEXT, failure_reason); "
    "returns(return_id PK, order_item_id FK, return_date TEXT, reason, refund_amount). Data covers calendar year 2025. SQLite dialect."
)

TEMPLATES = [
    ("Quarterly Business Review Prep", "Business Analyst", "The leadership team meets next week and wants evidence-based answers, not opinions."),
    ("Investor Update Deep-Dive", "Analytics Intern", "Investors asked pointed questions about growth quality. You need clear numbers fast."),
    ("Operations War Room", "Operations Analyst", "Complaints are up and the COO wants to know where the business is bleeding."),
]


def _validate_tasks(tasks: list[dict]) -> list[dict]:
    """Keep only tasks whose reference query actually runs and returns a usable answer key."""
    ok = []
    for i, t in enumerate(tasks):
        try:
            r = run_sql(t["reference_sql"])
        except SqlError:
            continue
        if 1 <= r.row_count <= 200 and len(r.columns) == len(t["expected_columns"]):
            ok.append({**t, "id": f"t{i + 1}"})
    return ok


def generate(db: Session, user_id: str, focus: str | None, difficulty: str, llm: MentorLLM | None) -> Mission:
    mission: dict | None = None
    source = "template"
    if llm:
        try:
            data = structured(
                llm,
                "You design realistic analytics missions for a learning platform. Write a business scenario that can be answered with the given database only. "
                "Each task must include a correct SQLite reference_sql whose result is the answer key and expected_columns matching its SELECT list. "
                "Never invent statistics outside the data. 3 tasks, 2 hints each, 3-4 expected insights with lowercase keyword groups.",
                f"Database: {SCHEMA_DOC}\nDifficulty: {difficulty}. Focus concept: {focus or 'any'}.",
                GEN_SCHEMA,
                max_tokens=6000,
            )
            tasks = _validate_tasks(data.get("tasks", []))
            if len(tasks) >= 2 and data.get("expected_insights"):
                mission = {**data, "tasks": tasks}
                source = "ai"
        except (LLMUnavailable, ValueError, KeyError) as e:
            log.warning("AI mission generation failed, using templates: %s", e)
    if mission is None:
        rng = random.Random(f"{user_id}-{focus}-{datetime.now(timezone.utc).date()}-{uuid.uuid4().hex[:4]}")
        f = (focus or "").lower()
        pool = [t for t in TASK_BANK if f and any(f in c.lower() or c.lower() in f for c in t["concepts"])] or TASK_BANK
        picked = rng.sample(pool, k=min(3, len(pool)))
        if len(picked) < 3:
            picked += rng.sample([t for t in TASK_BANK if t not in picked], k=3 - len(picked))
        title, role, hook = rng.choice(TEMPLATES)
        insights, seen = [], set()
        for t in picked:
            for ins in MISSION_MAP[t["from_mission"]]["expected_insights"]:
                if ins["id"] not in seen and len(insights) < 4:
                    seen.add(ins["id"])
                    insights.append(ins)
        mission = {
            "title": f"{title}{': ' + focus if focus else ''}",
            "company": "ShopKart, an online retailer.",
            "role": role,
            "scenario": f"{hook} Answer the questions below with ShopKart's 2025 data and summarise what it means.",
            "business_context": "Revenue counts delivered orders only. All data is for 2025.",
            "objectives": [t["prompt"].split(".")[0] for t in picked],
            "tasks": [{k: v for k, v in t.items() if k != "from_mission"} | {"id": f"t{i + 1}"} for i, t in enumerate(picked)],
            "expected_insights": insights,
        }
    mid = f"gen-{uuid.uuid4().hex[:10]}"
    full = {
        "mission_id": mid,
        "skill_category": "sql",
        "difficulty": difficulty,
        "estimated_minutes": 25,
        "required_concepts": sorted({c for t in mission["tasks"] for c in t["concepts"]})[:6],
        "dataset_reference": "shopkart-v1",
        "expected_deliverables": ["Queries for each task", "Findings summary", "Recommendations"],
        "rewards": {"xp": 120, "wood": 20, "stone": 15, "gold": 8},  # generated missions earn less than curated ones
        "next_mission": "ecommerce-revenue",
        **mission,
    }
    row = Mission(mission_id=mid, owner_user_id=user_id, source=source, skill_category="sql", difficulty=difficulty, title=full["title"][:160], data=full)
    db.add(row)
    db.commit()
    return row
