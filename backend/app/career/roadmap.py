"""Career Roadmap Service.

A roadmap is a goal template whose items point at real SkillSprint activities (practice paths,
missions, interviews). Status is recomputed from evidence on every read, and adaptive changes
(remedial practice, skipping material the learner has shown they know) are recorded with reasons.
Skills that aren't live yet are shown as "coming soon" and never block progress.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy.orm import Session

from .. import curriculum
from ..learner.context import LearnerContext, build_context
from ..learner.evidence import GOALS
from ..models import User
from ..models_ecosystem import CareerRoadmap

P = lambda pid, hrs: {"kind": "path", "ref": pid, "hours": hrs}  # noqa: E731
M = lambda mid, hrs: {"kind": "mission", "ref": mid, "hours": hrs}  # noqa: E731
I = lambda cat, hrs: {"kind": "interview", "ref": cat, "hours": hrs}  # noqa: E731
X = lambda label, hrs: {"kind": "external", "ref": label, "hours": hrs}  # noqa: E731,E741

TEMPLATES: dict[str, list[dict]] = {
    "data-analyst": [
        {"title": "SQL Fundamentals", "skills": ["SELECT", "Filtering", "Joins", "Aggregations"], "items": [P("fundamentals", 3), P("filtering", 3), P("joins", 4), P("aggregations", 4)]},
        {"title": "Advanced SQL", "skills": ["Subqueries", "Window functions", "CTEs", "Query optimisation"], "items": [P("subqueries", 4), P("window", 5), P("advanced", 5)]},
        {"title": "Python for Analytics", "skills": ["Python fundamentals", "Pandas", "NumPy", "Data cleaning"], "items": [X("Python for Analytics module", 25)]},
        {"title": "Data Visualisation", "skills": ["Tableau", "Power BI", "Dashboards", "Data storytelling"], "items": [X("Visualisation module", 20)]},
        {"title": "Industry Projects", "skills": ["E-commerce analytics", "Customer segmentation", "Revenue analysis"], "items": [M("ecommerce-revenue", 1), M("customer-segmentation", 1), M("product-performance", 1)]},
        {"title": "Interview Preparation", "skills": ["Technical interviews", "Business cases", "Portfolio review"], "items": [I("sql", 1), I("data-analyst", 1)]},
    ],
    "business-analytics": [
        {"title": "SQL for Business Questions", "skills": ["SELECT", "Filtering", "Joins", "Aggregations"], "items": [P("fundamentals", 3), P("filtering", 3), P("joins", 4), P("aggregations", 4)]},
        {"title": "Business Missions", "skills": ["Revenue analysis", "Retention", "Segmentation"], "items": [M("ecommerce-revenue", 1), M("customer-retention", 1), M("customer-segmentation", 1)]},
        {"title": "Advanced Analysis", "skills": ["Subqueries", "Window functions"], "items": [P("subqueries", 4), P("window", 5), M("payment-failures", 1)]},
        {"title": "Dashboards & Storytelling", "skills": ["Power BI", "Data storytelling"], "items": [X("Visualisation module", 15)]},
        {"title": "Interview Preparation", "skills": ["Business cases", "Analytics interviews"], "items": [I("data-analyst", 1)]},
    ],
    "product-manager": [
        {"title": "Data Literacy with SQL", "skills": ["SELECT", "Filtering", "Aggregations"], "items": [P("fundamentals", 3), P("filtering", 3), P("aggregations", 4)]},
        {"title": "Product Analytics Missions", "skills": ["Retention", "Funnels", "Payments"], "items": [M("customer-retention", 1), M("payment-failures", 1)]},
        {"title": "Product Management Core", "skills": ["Discovery", "Prioritisation", "Roadmapping"], "items": [X("Product Management module", 30)]},
        {"title": "Interview Preparation", "skills": ["Product sense", "Analytics cases"], "items": [I("data-analyst", 1)]},
    ],
    "ai-engineer": [
        {"title": "Data Foundations (SQL)", "skills": ["SELECT", "Joins", "Aggregations"], "items": [P("fundamentals", 3), P("joins", 4), P("aggregations", 4)]},
        {"title": "Python Engineering", "skills": ["Python", "APIs", "Testing"], "items": [X("Python module", 30)]},
        {"title": "Machine Learning Basics", "skills": ["Features", "Evaluation", "Model selection"], "items": [X("Machine Learning module", 30)]},
        {"title": "LLM Applications", "skills": ["Prompting", "RAG", "Agents", "Evaluation"], "items": [X("AI Engineering module", 35)]},
        {"title": "Applied Data Project", "skills": ["Customer segmentation"], "items": [M("customer-segmentation", 1)]},
        {"title": "Interview Preparation", "skills": ["SQL screens"], "items": [I("sql", 1)]},
    ],
    "full-stack": [
        {"title": "SQL & Data Modelling", "skills": ["SELECT", "Joins", "Aggregations"], "items": [P("fundamentals", 3), P("joins", 4), P("aggregations", 4)]},
        {"title": "Frontend Development", "skills": ["HTML/CSS", "React", "Accessibility"], "items": [X("Frontend module", 40)]},
        {"title": "Backend & APIs", "skills": ["REST", "Auth", "Databases"], "items": [X("Backend module", 40)]},
        {"title": "Data-backed Product Work", "skills": ["Payments analysis"], "items": [M("payment-failures", 1)]},
        {"title": "Interview Preparation", "skills": ["SQL screens"], "items": [I("sql", 1)]},
    ],
}

MISSION_TITLES = {"ecommerce-revenue": "Save a Struggling E-commerce Business", "customer-retention": "Why Are Customers Not Coming Back?", "product-performance": "Which Products Are Losing Money?", "payment-failures": "The Checkout Is Leaking Orders", "customer-segmentation": "Know Your Customers: Segmentation"}
INTERVIEW_TITLES = {"sql": "SQL mock interview", "data-analyst": "Data Analyst mock interview"}


def _item_status(item: dict, ctx: LearnerContext) -> dict:
    kind, ref = item["kind"], item["ref"]
    if kind == "path":
        p = next((x for x in ctx.paths if x["id"] == ref), None)
        pct = p["pct"] if p else 0
        return {"label": f"{curriculum.path_title(ref)} path", "href": f"/practice#path-{ref}", "progress": pct, "done": pct >= 0.8, "available": True, "evidence": f"{p['done']}/{p['total']} challenges" if p else ""}
    if kind == "mission":
        m = next((x for x in ctx.missions if x["id"] == ref), None)
        return {"label": f"Mission: {MISSION_TITLES.get(ref, ref)}", "href": f"/missions/{ref}", "progress": 1.0 if m and m["passed"] else 0.4 if m else 0, "done": bool(m and m["passed"]), "available": True, "evidence": f"Best score {m['score']}/100" if m else ""}
    if kind == "interview":
        runs = [i for i in ctx.interviews if i["category"] == ref]
        best = max((i["overall"] for i in runs), default=None)
        return {"label": INTERVIEW_TITLES.get(ref, ref), "href": f"/interviews?category={ref}", "progress": min(1.0, (best or 0) / 70), "done": best is not None and best >= 70, "available": True, "evidence": f"Best {best}/100" if best is not None else ""}
    return {"label": ref, "href": None, "progress": 0, "done": False, "available": False, "evidence": "Coming soon on SkillSprint"}


def _adaptations(ctx: LearnerContext, stage_paths: set[str]) -> tuple[list[dict], set[str], list[dict]]:
    """Returns (remedial items, paths considered demonstrated, adjustment records)."""
    remedial, skipped, notes = [], set(), []
    for st in ctx.struggles[:2]:
        if st["path"] in stage_paths:
            target = next(iter(curriculum.challenges_for_concept(st["concept"])), None)
            remedial.append({"kind": "remedial", "label": f"Targeted practice: {st['concept']}", "href": f"/practice/{target['id']}" if target else "/practice", "progress": 0, "done": False, "available": True, "hours": 1, "evidence": f"{st['fails']} of {st['attempts']} attempts missed"})
            remedial.append({"kind": "remedial", "label": f"Practice mission focused on {st['concept']}", "href": f"/missions?focus={st['concept']}", "progress": 0, "done": False, "available": True, "hours": 1, "evidence": "Generated for your gap"})
            notes.append({"id": f"remedial-{st['concept']}", "change": f"Added targeted {st['concept']} practice and a focused mission", "reason": f"You've missed {st['fails']} of {st['attempts']} {st['concept']} attempts, so we're closing that gap before moving on."})
    strong = {s["path"] for s in ctx.strengths if s["accuracy"] >= 0.85 and s["correct"] >= 2}
    exp = (ctx.goal or {}).get("experience")
    for pid in stage_paths:
        p = next((x for x in ctx.paths if x["id"] == pid), None)
        if not p or p["pct"] >= 0.8:
            continue
        if pid in strong and (exp in ("Intermediate", "Advanced") or p["pct"] >= 0.5):
            skipped.add(pid)
            notes.append({"id": f"skip-{pid}", "change": f"Marked {curriculum.path_title(pid)} as demonstrated", "reason": "You answer these concepts correctly and consistently, so repeating beginner practice would waste your time."})
    return remedial, skipped, notes


def compute(goal_id: str, ctx: LearnerContext) -> tuple[list[dict], list[dict], dict | None]:
    stages, notes, current_found = [], [], False
    for i, tpl in enumerate(TEMPLATES[goal_id]):
        items = []
        stage_paths = {it["ref"] for it in tpl["items"] if it["kind"] == "path"}
        remedial, skipped, adj = _adaptations(ctx, stage_paths)
        for it in tpl["items"]:
            s = {**_item_status(it, ctx), "kind": it["kind"], "hours": it["hours"]}
            if it["kind"] == "path" and it["ref"] in skipped:
                s.update(done=True, demonstrated=True, evidence=(s["evidence"] + " · demonstrated").strip(" ·"))
            items.append(s)
        available = [x for x in items if x["available"]]
        done = bool(available) and all(x["done"] for x in available)
        if not available:
            status = "coming_soon"
        elif done:
            status = "completed"
        elif not current_found:
            status = "current"
            current_found = True
            items = remedial + items  # adaptive practice goes first in the current stage only
            notes += adj
        else:
            status = "upcoming" if not any(s["status"] == "upcoming" for s in stages) else "locked"
        if status == "completed":
            notes += [n for n in adj if n["id"].startswith("skip-")]
        trackable = [x for x in items if x["available"]]
        stages.append({
            "index": i + 1,
            "title": tpl["title"],
            "skills": tpl["skills"],
            "status": status,
            "progress": round(sum(x["progress"] for x in trackable) / len(trackable), 2) if trackable else 0,
            "hours_remaining": sum(x["hours"] for x in items if not x["done"]),
            "items": items,
        })
    current = next((s for s in stages if s["status"] == "current"), None)
    nxt = None
    if current:
        item = next(x for x in current["items"] if x["available"] and not x["done"])
        reason = item["evidence"] if item.get("kind") == "remedial" else f"It's the next step in “{current['title']}”, your current stage."
        nxt = {"label": item["label"], "href": item["href"], "reason": reason, "stage": current["title"]}
    return stages, notes, nxt


def get_or_none(db: Session, user: User) -> dict | None:
    rm = db.get(CareerRoadmap, user.id)
    if rm is None:
        return None
    ctx = build_context(db, user)
    stages, notes, nxt = compute(rm.goal_id, ctx)
    # Record new adaptive changes once, with timestamps, so the learner can see how the plan evolved.
    known = {a["id"] for a in rm.adjustments or []}
    new = [{**n, "at": datetime.now(timezone.utc).isoformat()} for n in notes if n["id"] not in known]
    if new or rm.stages != stages:
        rm.adjustments = (rm.adjustments or []) + new
        rm.stages = stages
        db.commit()
    done = sum(1 for s in stages if s["status"] == "completed")
    live = [s for s in stages if s["status"] != "coming_soon"]
    return {
        "goal": {"id": rm.goal_id, "label": GOALS[rm.goal_id], "experience": rm.experience},
        "stages": stages,
        "next_action": nxt,
        "adjustments": list(reversed(rm.adjustments or []))[:10],
        "summary": {"stages_completed": done, "stages_total": len(stages), "live_stages": len(live), "hours_remaining": sum(s["hours_remaining"] for s in live)},
    }


def set_goal(db: Session, user: User, goal_id: str, experience: str) -> dict:
    if goal_id not in TEMPLATES:
        raise ValueError("Unknown goal")
    rm = db.get(CareerRoadmap, user.id)
    if rm is None:
        rm = CareerRoadmap(user_id=user.id, goal_id=goal_id, experience=experience, stages=[], adjustments=[])
        db.add(rm)
    else:
        rm.goal_id, rm.experience, rm.adjustments = goal_id, experience, []
    db.commit()
    return get_or_none(db, user)  # type: ignore[return-value]
