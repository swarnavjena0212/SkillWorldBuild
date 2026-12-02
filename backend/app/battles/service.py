"""Competition Service: scheduled, fair, server-scored skill battles.

Fairness rules (also shown to players):
* Everything is timed and scored on the server; the browser never sends scores or times.
* Each problem slot has several variants of equal difficulty (same query shape, different
  parameters). Each player gets a variant per slot chosen from a hash of player and battle.
* Answers are validated by running the player's SQL against the dataset and comparing results.
* A solved slot can't be resubmitted; submissions are rate limited.
* Score = slot points (by difficulty) minus 10% per wrong attempt (never below half), plus a
  completion bonus. Speed is never scored directly; it's only the last tie-breaker.
* Tie-breaks: score, then problems solved, then fewer wrong attempts, then earlier final solve.
* Suspicious patterns are flagged for human review and never change results automatically.
"""

from __future__ import annotations

import hashlib
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .. import rewards
from ..models import Profile, User
from ..models_ecosystem import Competition, CompetitionFlag, CompetitionParticipant, CompetitionResult, CompetitionSubmission
from ..sandbox.runner import SqlError, compare, expected_result, run_sql

CITIES = ["Mumbai", "Delhi", "Bengaluru", "Pune"]
CATEGORIES_ = ["Electronics", "Fashion", "Home & Kitchen", "Sports"]
MONTHS = ["03", "06", "09", "11"]

# slot -> list of variants (same shape, different parameter) with difficulty points
SLOTS = [
    {"points": 100, "difficulty": "Easy", "variants": [
        {"id": f"cust-{c}", "prompt": f"How many customers are based in {c}? Return one column: customers.", "sql": f"SELECT COUNT(*) AS customers FROM customers WHERE city = '{c}'"} for c in CITIES]},
    {"points": 150, "difficulty": "Medium", "variants": [
        {"id": f"catrev-{k[:4].lower()}", "prompt": f"Total delivered revenue (quantity × unit_price) for the '{k}' category, rounded to 2 decimals. Return one column: revenue.", "sql": f"SELECT ROUND(SUM(oi.quantity * oi.unit_price), 2) AS revenue FROM orders o JOIN order_items oi ON oi.order_id = o.order_id JOIN products p ON p.product_id = oi.product_id WHERE o.status = 'delivered' AND p.category = '{k}'"} for k in CATEGORIES_]},
    {"points": 200, "difficulty": "Medium", "variants": [
        {"id": f"top-{m}", "prompt": f"Top 3 products by units sold (delivered orders) in month {m} of 2025. Return name and units, highest first (ties by name).", "sql": f"SELECT p.name, SUM(oi.quantity) AS units FROM orders o JOIN order_items oi ON oi.order_id = o.order_id JOIN products p ON p.product_id = oi.product_id WHERE o.status = 'delivered' AND strftime('%m', o.order_date) = '{m}' GROUP BY p.product_id ORDER BY units DESC, p.name LIMIT 3", "ordered": True} for m in MONTHS]},
    {"points": 250, "difficulty": "Hard", "variants": [
        {"id": f"loyal-{c}", "prompt": f"How many customers in {c} have 3 or more delivered orders? Return one column: loyal_customers.", "sql": f"SELECT COUNT(*) AS loyal_customers FROM (SELECT o.customer_id FROM orders o JOIN customers c ON c.customer_id = o.customer_id WHERE c.city = '{c}' AND o.status = 'delivered' GROUP BY o.customer_id HAVING COUNT(*) >= 3)"} for c in CITIES]},
]
COMPLETION_BONUS = 100
WRONG_PENALTY = 0.10
RULES = [
    "Every player gets an equivalent problem set: same structure and difficulty, different parameters.",
    "Answers are checked on the server by running your query; scores and times are never taken from the browser.",
    "Points: Easy 100, Medium 150 and 200, Hard 250. Each wrong attempt on a problem costs 10% of its points (you always keep at least half). Solving all four adds 100.",
    "Speed isn't scored. Ties are broken by problems solved, then fewer wrong attempts, then the earlier time of your final correct answer.",
    "Once a problem is solved it's locked. Submissions are rate limited.",
    "Unusual activity is reviewed by a person; nothing is penalised automatically.",
]


def _utc(d: datetime) -> datetime:
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def ensure_schedule(db: Session, now: datetime) -> None:
    """Keeps a rolling calendar: today's daily sprint, weekly events, and announced future battles."""
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    wanted = []
    for d in (-1, 0, 1):
        day = today + timedelta(days=d)
        wanted.append((f"daily-{day:%Y%m%d}", "Daily SQL Sprint", "sql", "Mixed", day, day + timedelta(hours=23, minutes=59), True, "None, open to everyone"))
    days_to_sat = (5 - today.weekday()) % 7
    sat = today + timedelta(days=days_to_sat, hours=14)
    for s in (sat - timedelta(days=7), sat):
        wanted.append((f"sql-saturday-{s:%Y%m%d}", "SQL Saturday", "sql", "Mixed", s, s + timedelta(hours=2), True, "Complete the SQL Fundamentals path"))
    days_to_wed = (2 - today.weekday()) % 7
    wed = today + timedelta(days=days_to_wed, hours=15)
    wanted.append((f"analytics-showdown-{wed:%Y%m%d}", "Data Analytics Showdown", "data-analytics", "Hard", wed, wed + timedelta(hours=2), True, "Complete the Joins and Aggregations paths"))
    nxt = today + timedelta(days=21)
    wanted.append(("python-speed-1", "Python Speed Challenge", "python", "Medium", nxt, nxt + timedelta(hours=2), False, "Opens when the Python module launches"))
    wanted.append(("ai-eng-championship-1", "AI Engineering Championship", "ai-engineering", "Hard", nxt + timedelta(days=7), nxt + timedelta(days=7, hours=3), False, "Opens when the AI Engineering module launches"))
    for cid, title, cat, diff, start, end, available, entry in wanted:
        if db.get(Competition, cid) is None:
            db.add(Competition(id=cid, title=title, category=cat, difficulty=diff, starts_at=start, ends_at=end, config={"available": available, "entry": entry, "rewards": {"winner": {"xp": 300, "gold": 30, "league_points": 120, "badge": "battle-champion"}, "top10pct": {"xp": 180, "gold": 15, "league_points": 60}, "finisher": {"xp": 80, "wood": 15, "league_points": 20}}, "description": "Four SQL problems on the ShopKart dataset." if available else "Announced. Registration opens with the module."}))
    db.commit()


def status(c: Competition, now: datetime) -> str:
    if not c.config.get("available", True):
        return "announced"
    if now < _utc(c.starts_at):
        return "upcoming"
    if now <= _utc(c.ends_at):
        return "active"
    return "completed"


def entry_met(c: Competition, ctx_paths: list[dict]) -> tuple[bool, str]:
    need = {"SQL Saturday": ["fundamentals"], "Data Analytics Showdown": ["joins", "aggregations"]}.get(c.title, [])
    pct = {p["id"]: p["pct"] for p in ctx_paths}
    missing = [p for p in need if pct.get(p, 0) < 1]
    return (not missing, "" if not missing else f"Complete the {', '.join(missing)} path first.")


def variant_for(comp_id: str, user_id: str, slot: int) -> dict:
    h = int(hashlib.sha256(f"{comp_id}:{user_id}:{slot}".encode()).hexdigest(), 16)
    vs = SLOTS[slot]["variants"]
    return vs[h % len(vs)]


def problems(comp: Competition, user_id: str, subs: list[CompetitionSubmission]) -> list[dict]:
    out = []
    for i, slot in enumerate(SLOTS):
        v = variant_for(comp.id, user_id, i)
        mine = [s for s in subs if s.slot == i]
        solved = any(s.correct for s in mine)
        wrong = sum(1 for s in mine if not s.correct)
        out.append({"slot": i, "difficulty": slot["difficulty"], "points": slot["points"], "prompt": v["prompt"], "solved": solved, "wrong_attempts": wrong})
    return out


def submit(db: Session, comp: Competition, user: User, slot: int, sql: str, now: datetime) -> dict:
    if status(comp, now) != "active":
        raise PermissionError("This battle isn't running right now.")
    part = db.scalar(select(CompetitionParticipant).where(CompetitionParticipant.competition_id == comp.id, CompetitionParticipant.user_id == user.id))
    if part is None:
        raise PermissionError("Register for the battle first.")
    if not 0 <= slot < len(SLOTS):
        raise ValueError("Unknown problem")
    subs = list(db.scalars(select(CompetitionSubmission).where(CompetitionSubmission.competition_id == comp.id, CompetitionSubmission.user_id == user.id)))
    if any(s.slot == slot and s.correct for s in subs):
        raise FileExistsError("You've already solved this problem.")
    v = variant_for(comp.id, user.id, slot)
    try:
        ok, msg = compare(run_sql(sql), expected_result(v["sql"]), v.get("ordered", False))
    except SqlError as e:
        ok, msg = False, str(e)
    s = CompetitionSubmission(competition_id=comp.id, user_id=user.id, slot=slot, variant=v["id"], sql=sql[:5000], correct=ok, submitted_at=now)
    db.add(s)
    # Review-only signals.
    if ok and not [x for x in subs if x.slot == slot] and (now - _utc(part.registered_at)) < timedelta(seconds=20) and slot >= 2:
        db.add(CompetitionFlag(competition_id=comp.id, user_id=user.id, kind="very_fast_solve", detail=f"Slot {slot} solved first try within 20 s of registering."))
    if len(subs) + 1 == 25:
        db.add(CompetitionFlag(competition_id=comp.id, user_id=user.id, kind="high_volume", detail="25 submissions in one battle."))
    db.commit()
    return {"correct": ok, "message": msg}


def _score_rows(db: Session, comp: Competition) -> list[dict]:
    parts = list(db.scalars(select(CompetitionParticipant).where(CompetitionParticipant.competition_id == comp.id)))
    subs = list(db.scalars(select(CompetitionSubmission).where(CompetitionSubmission.competition_id == comp.id).order_by(CompetitionSubmission.submitted_at)))
    rows = []
    for p in parts:
        mine = [s for s in subs if s.user_id == p.user_id]
        score = solved = wrong_total = 0
        last = None
        for i, slot in enumerate(SLOTS):
            ss = [s for s in mine if s.slot == i]
            first_ok = next((s for s in ss if s.correct), None)
            wrong = sum(1 for s in ss if not s.correct and (first_ok is None or _utc(s.submitted_at) <= _utc(first_ok.submitted_at)))
            wrong_total += wrong
            if first_ok:
                solved += 1
                score += round(slot["points"] * max(0.5, 1 - WRONG_PENALTY * wrong))
                t = _utc(first_ok.submitted_at)
                last = t if last is None or t > last else last
        if solved == len(SLOTS):
            score += COMPLETION_BONUS
        rows.append({"user_id": p.user_id, "score": score, "solved": solved, "wrong": wrong_total, "last_solve": last, "registered": _utc(p.registered_at), "league": None})
    far = datetime.max.replace(tzinfo=timezone.utc)
    rows.sort(key=lambda r: (-r["score"], -r["solved"], r["wrong"], r["last_solve"] or far, r["registered"]))
    for i, r in enumerate(rows):
        r["rank"] = i + 1
    return rows


def leaderboard(db: Session, comp: Competition, viewer_id: str | None, limit: int = 50) -> list[dict]:
    if comp.finalized:
        res = list(db.scalars(select(CompetitionResult).where(CompetitionResult.competition_id == comp.id).order_by(CompetitionResult.rank)))
        rows = [{"user_id": r.user_id, "rank": r.rank, "score": r.score, "solved": r.solved, "rewards": r.detail.get("rewards")} for r in res]
    else:
        rows = _score_rows(db, comp)
    out = []
    for r in rows[:limit] + [r for r in rows[limit:] if r["user_id"] == viewer_id]:
        u = db.get(User, r["user_id"])
        prof = db.get(Profile, r["user_id"])
        part = db.scalar(select(CompetitionParticipant).where(CompetitionParticipant.competition_id == comp.id, CompetitionParticipant.user_id == r["user_id"]))
        out.append({
            "rank": r["rank"],
            "display_name": u.display_name if u else "Learner",  # public name only
            "avatar": prof.avatar if prof else None,
            "score": r["score"],
            "solved": r["solved"],
            "league": (part and getattr(part, "league", None)) or None,
            "status": "finished" if r["solved"] == len(SLOTS) else "competing" if status(comp, datetime.now(timezone.utc)) == "active" else "final",
            "is_you": r["user_id"] == viewer_id,
            "rewards": r.get("rewards"),
        })
    return out


def finalize(db: Session, comp: Competition, now: datetime) -> None:
    """Runs once after the end time: fixes the ranking and grants rewards through the Reward Service."""
    if comp.finalized or status(comp, now) != "completed":
        return
    rows = _score_rows(db, comp)
    n = len(rows)
    rw = comp.config["rewards"]
    for r in rows:
        tier = None
        if r["solved"] > 0:
            tier = "winner" if r["rank"] == 1 else "top10pct" if r["rank"] <= max(1, n // 10) else "finisher"
        detail = {"participants": n, "wrong": r["wrong"], "tier": tier, "rewards": rw.get(tier) if tier else None}
        db.add(CompetitionResult(competition_id=comp.id, user_id=r["user_id"], rank=r["rank"], score=r["score"], solved=r["solved"], detail=detail))
        if tier:
            t = rw[tier]
            rewards.grant(db, r["user_id"], "competition", comp.id, f"{comp.title}: rank {r['rank']} of {n}", xp=t.get("xp", 0), wood=t.get("wood", 0), gold=t.get("gold", 0), league_points=t.get("league_points", 0), badge=t.get("badge"))
    comp.finalized = True
    db.commit()
