"""Server-side Practice Arena grading and why it matters for SkillProof."""

from app.sandbox.practice import ANSWERS
from tests.conftest import attempt, register

ALL = list(ANSWERS)  # 18 challenges


def _sql_skill(c):
    return next(s for s in c.get("/api/skillproof").json()["passport"]["skills"] if s["id"] == "sql")


def test_lesson_style_solutions_pass_including_postgres_date_trunc(client_factory):
    c = client_factory()
    register(c, "practice-pg@example.com")
    x1 = "WITH monthly AS (SELECT DATE_TRUNC('month', order_date) AS month, SUM(total_amount) AS revenue FROM orders GROUP BY 1) SELECT month, revenue, LAG(revenue) OVER (ORDER BY month) AS prev_revenue FROM monthly;"
    r = c.post("/api/practice/x1/check", json={"sql": x1}).json()
    assert r["correct"] and r["verified"] and r["result"]["row_count"] == 9
    wrong = c.post("/api/practice/w2/check", json={"sql": "SELECT order_id, total_amount FROM orders WHERE total_amount > 5000", "failed_checks": ["Sorts largest first"]}).json()
    assert wrong["correct"] is False and "order" in wrong["message"]
    assert c.post("/api/practice/zz9/check", json={"sql": "SELECT 1"}).status_code == 404
    assert c.post("/api/practice/f1/check", json={"sql": "DELETE FROM customers"}).json()["correct"] is False


def test_browser_reported_results_cannot_demonstrate_a_skill(client_factory):
    c = client_factory()
    register(c, "faker@example.com")
    forged = [attempt(cid, "X", "fundamentals", True) for cid in ALL]
    for e in forged:
        e["payload"]["verified"] = True  # a client trying to forge the flag
    c.post("/api/learning/events", json=forged)
    sql = _sql_skill(c)
    assert sql["tier"] == "practised" and any("self-reported" in e for e in sql["evidence"])
    assert c.get("/api/skillproof").json()["passport"]["challenges"]["verified"] == 0


def test_server_graded_practice_demonstrates_skill(client_factory):
    c = client_factory()
    register(c, "honest@example.com")
    for cid in ALL[:9]:
        assert c.post(f"/api/practice/{cid}/check", json={"sql": ANSWERS[cid]["sql"]}).json()["correct"], cid
    sql = _sql_skill(c)
    assert sql["tier"] == "demonstrated"
    assert any("verified by the server" in e for e in sql["evidence"])
    # The mentor sees the same verified attempts in its context.
    assert c.get("/api/mentor/progress").json()["summary"]["verified_unique"] == 9


def test_paused_tracking_still_grades_but_records_nothing(client_factory):
    c = client_factory()
    register(c, "paused@example.com")
    c.put("/api/mentor/tracking", json={"paused": True})
    assert c.post("/api/practice/f1/check", json={"sql": ANSWERS["f1"]["sql"]}).json()["correct"]
    assert c.get("/api/mentor/progress").json()["summary"]["attempts"] == 0


def test_team_rewards_ignore_keyword_padding(client_factory):
    owner, mate = client_factory(), client_factory()
    register(owner, "pad-owner@example.com")
    register(mate, "pad-mate@example.com")
    t = owner.post("/api/teams", json={"challenge_id": "checkout-rescue", "name": "Padders"}).json()
    mate.post("/api/teams/join", json={"code": t["invite_code"]})
    owner.put(f"/api/teams/{t['id']}/work", json={"sql": "SELECT 1", "submit": True})  # wrong SQL
    stuffed = "wallet wallet cancel abandon timeout gateway " * 10  # keyword padding, no analysis
    mate.put(f"/api/teams/{t['id']}/work", json={"text": stuffed, "submit": True})
    final = owner.post(f"/api/teams/{t['id']}/submit", json={"summary": "recommend " * 30}).json()
    basis = final["submission"]["evaluation"]["reward_basis"]
    grant = next(g for g in mate.get("/api/rewards/pending").json() if g["source_type"] == "team")
    assert grant["xp"] == round(240 * basis / 100)  # reward follows the objective basis only
    assert basis < final["submission"]["score"]  # padding raised the report score, not the reward
