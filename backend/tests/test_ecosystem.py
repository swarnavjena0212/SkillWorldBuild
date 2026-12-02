"""Roadmap, SkillProof, Learning Twin, interviews, teams and live battles."""

from datetime import datetime, timedelta, timezone

from app.battles.service import SLOTS, variant_for
from app.db import SessionLocal
from app.missions.catalog import MISSION_MAP
from app.models_ecosystem import Competition, CompetitionResult
from tests.conftest import attempt, register


def _pass_mission(c, mid="ecommerce-revenue"):
    for t in MISSION_MAP[mid]["tasks"]:
        c.post(f"/api/missions/{mid}/tasks/{t['id']}/run", json={"sql": t["reference_sql"]})
    return c.post(f"/api/missions/{mid}/submit", json={"findings": "Revenue fell in Q4 across all categories while cancellations rose. I recommend we investigate cancellations."}).json()


# ---------------------------------------------------------------- roadmap

def test_roadmap_adapts_to_gaps_and_records_reasons(client_factory):
    c = client_factory()
    register(c, "roadmap@example.com")
    assert c.get("/api/roadmap").json() == {"goal": None}
    rm = c.put("/api/roadmap", json={"goal_id": "data-analyst", "experience": "Beginner"}).json()
    assert [s["status"] for s in rm["stages"]][:2] == ["current", "upcoming"]
    assert rm["stages"][2]["status"] == "coming_soon"  # Python isn't live: shown, never blocking
    c.post("/api/learning/events", json=[attempt("j1", "LEFT JOIN", "joins", False, ["Keeps unmatched rows"])] * 3)
    rm = c.get("/api/roadmap").json()
    first = rm["stages"][0]["items"][0]
    assert first["kind"] == "remedial" and "LEFT JOIN" in first["label"]
    assert any("LEFT JOIN" in a["reason"] for a in rm["adjustments"])
    assert "LEFT JOIN" in rm["next_action"]["label"]
    assert c.put("/api/roadmap", json={"goal_id": "astronaut"}).status_code == 422


# ---------------------------------------------------------------- SkillProof

def test_skillproof_tiers_and_privacy(client_factory):
    owner, other, anon = client_factory(), client_factory(), client_factory()
    register(owner, "proof@example.com", name="Proof Owner")
    register(other, "viewer@example.com")
    sp = owner.get("/api/skillproof").json()
    handle = sp["settings"]["handle"]
    assert sp["settings"]["visibility"] == "private"
    assert anon.get(f"/api/skillproof/public/{handle}").status_code == 404
    _pass_mission(owner)
    sql = next(s for s in owner.get("/api/skillproof").json()["passport"]["skills"] if s["id"] == "sql")
    assert sql["tier"] == "project_proven"
    owner.put("/api/skillproof", json={"visibility": "league", "headline": "Aspiring analyst"})
    assert anon.get(f"/api/skillproof/public/{handle}").status_code == 404  # league-only hides from the open web
    assert other.get(f"/api/skillproof/public/{handle}").status_code == 200
    owner.put("/api/skillproof", json={"visibility": "public", "sections": {"interviews": False}})
    pub = anon.get(f"/api/skillproof/public/{handle}").json()
    text = str(pub)
    assert pub["display_name"] == "Proof Owner" and "proof@example.com" not in text and "interviews" not in pub
    assert "user_id" not in text and pub["projects"][0]["kind"] == "mission"
    assert "not a formal" in pub["disclaimer"]
    assert other.put("/api/skillproof", json={"handle": handle}).status_code == 409


# ---------------------------------------------------------------- Learning Twin

def test_twin_shares_context_and_accepts_corrections(client_factory):
    c, other = client_factory(), client_factory()
    register(c, "twin@example.com")
    register(other, "twin-other@example.com")
    c.post("/api/learning/events", json=[attempt("s1", "Scalar subquery", "subqueries", False, ["Uses a subquery"])] * 3 + [attempt("j1", "INNER JOIN", "joins", True)] * 3)
    t = c.get("/api/twin").json()
    assert t["gaps"][0]["concept"] == "Scalar subquery"
    assert any("Scalar subquery" in i["text"] for i in t["insights"])
    assert all(r["reason"] for r in t["recommendations"])
    assert other.get("/api/twin").json()["gaps"] == []  # no leakage between users
    c.put("/api/twin/corrections", json={"known_concepts": ["Scalar subquery"], "dismissed_insights": [t["insights"][0]["id"]]})
    t2 = c.get("/api/twin").json()
    assert t2["gaps"] == [] and t2["self_reported_known"] == ["Scalar subquery"]
    assert t["insights"][0]["id"] not in [i["id"] for i in t2["insights"]]
    # The mentor reads the same context: its progress view reflects the correction too.
    assert c.get("/api/mentor/progress").json()["needs_improvement"] == []


# ---------------------------------------------------------------- interviews

def test_interview_adapts_and_reports(client_factory):
    c = client_factory()
    register(c, "interview@example.com")
    assert c.post("/api/interviews", json={"category": "python"}).status_code == 422
    s = c.post("/api/interviews", json={"category": "sql", "difficulty": "Medium", "duration": 10}).json()
    q1 = s["current_question"]
    assert s["mode"] == "rubric" and q1["number"] == 1
    weak = c.post(f"/api/interviews/{s['id']}/answer", json={"answer": "Not sure."}).json()
    assert weak["evaluation"]["score"] <= 40
    nxt = weak["next_question"]
    assert nxt["concept"] == q1["concept"] and nxt["follow_up"] and nxt["level"] <= q1["level"]
    strong = "INNER JOIN keeps only matching rows in both tables. LEFT JOIN keeps all rows from the left table and unmatched columns become NULL. For example, customers with no orders. WHERE filters rows before grouping and HAVING filters groups after aggregation, e.g. HAVING COUNT(*) > 1. Use IS NULL, COALESCE, GROUP BY, ORDER BY DESC LIMIT."
    res = None
    for _ in range(3):
        res = c.post(f"/api/interviews/{s['id']}/answer", json={"answer": strong}).json()
        if res["done"]:
            break
    assert res["done"] and res["report"]["answered"] == 4
    rep = res["report"]
    assert set(rep["scores"]) == {"technical_knowledge", "problem_solving", "communication_clarity", "conceptual_understanding"}
    assert rep["mode"] == "rubric" and "not a hiring assessment" in rep["note"]
    assert c.post(f"/api/interviews/{s['id']}/answer", json={"answer": "late"}).status_code == 409
    assert c.get("/api/interviews").json()["history"][0]["id"] == s["id"]
    assert len([g for g in c.get("/api/rewards/pending").json() if g["source_type"] == "interview"]) == 1


def test_interviews_are_private(client_factory):
    a, b = client_factory(), client_factory()
    register(a, "iv-a@example.com")
    register(b, "iv-b@example.com")
    s = a.post("/api/interviews", json={"category": "data-analyst"}).json()
    assert b.get(f"/api/interviews/{s['id']}").status_code == 404
    assert b.post(f"/api/interviews/{s['id']}/answer", json={"answer": "x"}).status_code == 404


# ---------------------------------------------------------------- teams

def test_team_permissions_credit_and_safety(client_factory):
    owner, mate, outsider, lurker = client_factory(), client_factory(), client_factory(), client_factory()
    register(owner, "team-owner@example.com", name="Owner")
    register(mate, "team-mate@example.com", name="Mate")
    register(outsider, "team-out@example.com")
    register(lurker, "team-lurk@example.com", name="Lurker")
    t = owner.post("/api/teams", json={"challenge_id": "checkout-rescue", "name": "Data Crew"}).json()
    code = t["invite_code"]
    assert outsider.get(f"/api/teams/{t['id']}").status_code == 404
    assert mate.post("/api/teams/join", json={"code": "WRONG123"}).status_code == 404
    joined = mate.post("/api/teams/join", json={"code": code}).json()
    assert joined["invite_code"] is None  # only the owner sees the invite code
    assert "user_id" not in str(joined) and all("@" not in str(m) for m in joined["members"])
    lurker.post("/api/teams/join", json={"code": code})
    roles = {m["display_name"]: m for m in owner.get(f"/api/teams/{t['id']}").json()["members"]}
    assert roles["Mate"]["role"] == "analysis" and roles["Lurker"]["role"] == "plan"
    # A member can't write another member's part; each saves only their own role.
    sql = "SELECT method, ROUND(100.0 * SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) / COUNT(*), 1) AS failure_rate_pct FROM payments WHERE paid_at >= '2025-11-01' GROUP BY method ORDER BY failure_rate_pct DESC"
    r = owner.put(f"/api/teams/{t['id']}/work", json={"sql": sql, "submit": True}).json()
    assert r["check"]["score"] == 100
    assert mate.post(f"/api/teams/{t['id']}/submit", json={"summary": "x"}).status_code == 403
    assert owner.post(f"/api/teams/{t['id']}/submit", json={"summary": "too early"}).status_code == 409
    mate.put(f"/api/teams/{t['id']}/work", json={"text": "Wallet users are hit hardest: gateway timeout failures since November lead to cancelled and abandoned orders, so revenue and repeat purchases drop. I'd also check whether customers retried with UPI or card and how much revenue was lost.", "submit": True})
    final = owner.post(f"/api/teams/{t['id']}/submit", json={"summary": "Wallet payments fail at 37% since November due to gateway timeouts, causing abandoned orders. We recommend escalating with the provider and adding a UPI fallback."}).json()
    members = {m["display_name"]: m for m in final["submission"]["evaluation"]["members"]}
    assert members["Owner"]["contributed"] and members["Mate"]["contributed"] and not members["Lurker"]["contributed"]
    assert any(g["source_type"] == "team" for g in mate.get("/api/rewards/pending").json())
    assert not any(g["source_type"] == "team" for g in lurker.get("/api/rewards/pending").json())  # no credit without work
    lurker_proof = lurker.get("/api/skillproof").json()["passport"]["projects"]
    assert not any(p["kind"] == "team" for p in lurker_proof)
    mate_proof = mate.get("/api/skillproof").json()["passport"]["projects"]
    assert any(p["kind"] == "team" and "Impact analysis" in p["contribution"] for p in mate_proof)
    # Block and report use opaque member ids.
    lurk_member = roles["Lurker"]["member_id"]
    assert owner.post(f"/api/teams/{t['id']}/report", json={"member_id": lurk_member, "reason": "spam"}).json()["ok"]
    t2 = owner.post("/api/teams", json={"challenge_id": "bi-solution", "name": "Second"}).json()
    owner.post(f"/api/teams/{t['id']}/block", json={"member_id": lurk_member})
    assert lurker.post("/api/teams/join", json={"code": t2["invite_code"]}).status_code == 409


# ---------------------------------------------------------------- battles

def _make_battle(cid: str, start_offset_h: float, length_h: float = 2):
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        db.add(Competition(id=cid, title="Test Sprint", category="sql", difficulty="Mixed", starts_at=now + timedelta(hours=start_offset_h), ends_at=now + timedelta(hours=start_offset_h + length_h), config={"available": True, "entry": "None", "rewards": {"winner": {"xp": 300, "league_points": 120, "badge": "battle-champion"}, "top10pct": {"xp": 180}, "finisher": {"xp": 80}}, "description": "test"}))
        db.commit()


def _user_id(c) -> str:
    return c.get("/api/auth/me").json()["id"]


def test_battle_fairness_scoring_and_rewards(client_factory):
    a, b = client_factory(), client_factory()
    register(a, "battle-a@example.com", name="Alpha")
    register(b, "battle-b@example.com", name="Bravo")
    _make_battle("test-battle-1", -0.5)
    assert a.post("/api/battles/test-battle-1/submit", json={"slot": 0, "sql": "SELECT 1"}).status_code == 403  # not registered
    for c in (a, b):
        assert c.post("/api/battles/test-battle-1/register", json={"league": "Gold"}).json()["registered"]
    detail = a.get("/api/battles/test-battle-1").json()
    assert len(detail["problems"]) == len(SLOTS) and "sql" not in str(detail["problems"]).lower().split("prompt")[0]
    ua, ub = _user_id(a), _user_id(b)
    # Alpha: one wrong attempt then solves slots 0 and 1. Bravo: solves slot 0 cleanly.
    assert a.post("/api/battles/test-battle-1/submit", json={"slot": 0, "sql": "SELECT 0"}).json()["correct"] is False
    for slot in (0, 1):
        assert a.post("/api/battles/test-battle-1/submit", json={"slot": slot, "sql": variant_for("test-battle-1", ua, slot)["sql"]}).json()["correct"]
    assert b.post("/api/battles/test-battle-1/submit", json={"slot": 0, "sql": variant_for("test-battle-1", ub, 0)["sql"]}).json()["correct"]
    dup = a.post("/api/battles/test-battle-1/submit", json={"slot": 0, "sql": variant_for("test-battle-1", ua, 0)["sql"]})
    assert dup.status_code == 409  # solved problems are locked
    board = a.get("/api/battles/test-battle-1").json()["leaderboard"]
    assert [r["display_name"] for r in board] == ["Alpha", "Bravo"]
    assert board[0]["score"] == 90 + 150 and board[1]["score"] == 100  # 10% penalty for the wrong attempt
    assert board[0]["league"] == "Gold" and "@" not in str(board)
    # End the battle: results are fixed once and rewards granted through the ledger.
    with SessionLocal() as db:
        comp = db.get(Competition, "test-battle-1")
        comp.ends_at = datetime.now(timezone.utc) - timedelta(minutes=1)
        db.commit()
    assert a.post("/api/battles/test-battle-1/submit", json={"slot": 2, "sql": "SELECT 1"}).status_code == 403
    a.get("/api/battles/test-battle-1")
    a.get("/api/battles/test-battle-1")  # finalising twice must not duplicate anything
    with SessionLocal() as db:
        assert db.query(CompetitionResult).filter_by(competition_id="test-battle-1").count() == 2
    grant = next(g for g in a.get("/api/rewards/pending").json() if g["source_type"] == "competition")
    assert grant["badge"] == "battle-champion" and grant["xp"] == 300


def test_battle_window_and_listing(client_factory):
    c = client_factory()
    register(c, "battle-list@example.com")
    _make_battle("test-battle-future", 5)
    c.post("/api/battles/test-battle-future/register", json={})
    assert c.post("/api/battles/test-battle-future/submit", json={"slot": 0, "sql": "SELECT 1"}).status_code == 403
    lst = c.get("/api/battles").json()
    assert lst["active"] and any(b["status"] == "announced" for b in lst["upcoming"])
    saturday = next(b for b in lst["upcoming"] + lst["active"] if b["title"] == "SQL Saturday")
    if saturday["status"] in ("upcoming", "active"):
        assert c.post(f"/api/battles/{saturday['id']}/register", json={}).status_code == 403  # entry requirement


def test_home_next_answers_what_to_do(client_factory):
    c = client_factory()
    register(c, "home@example.com")
    h = c.get("/api/home/next").json()
    assert h["today"]["reason"] and h["next_mission"]["mission_id"] and h["battle"]
