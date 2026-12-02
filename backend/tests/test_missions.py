"""Real-World Missions: sandbox safety, objective grading, reports, rewards and isolation."""

from app.missions.catalog import MISSION_MAP
from tests.conftest import register

REV = MISSION_MAP["ecommerce-revenue"]


def test_sandbox_blocks_writes_and_internals(client_factory):
    c = client_factory()
    register(c, "sandbox@example.com")
    assert c.post("/api/sql/run", json={"sql": "DELETE FROM orders"}).status_code == 400
    assert c.post("/api/sql/run", json={"sql": "SELECT 1; DROP TABLE orders"}).status_code == 400
    assert c.post("/api/sql/run", json={"sql": "SELECT * FROM sqlite_master"}).status_code == 400
    ok = c.post("/api/sql/run", json={"sql": "SELECT COUNT(*) FROM customers"})
    assert ok.status_code == 200 and ok.json()["rows"][0][0] == 480
    tables = {t["name"] for t in c.get("/api/sql/dataset").json()["tables"]}
    assert tables == {"customers", "products", "orders", "order_items", "payments", "returns"}


def test_mission_list_hides_answer_keys(client_factory):
    c = client_factory()
    register(c, "mlist@example.com")
    missions = c.get("/api/missions").json()
    assert len([m for m in missions if m["source"] == "catalog"]) == 5
    detail = c.get("/api/missions/ecommerce-revenue").json()
    assert "reference_sql" not in str(detail) and detail["mission"]["tasks"][0]["hint_count"] == 3


def test_full_mission_flow_and_single_reward(client_factory):
    c = client_factory()
    register(c, "mission@example.com")
    wrong = c.post("/api/missions/ecommerce-revenue/tasks/monthly-revenue/run", json={"sql": "SELECT strftime('%m', order_date) m, COUNT(*) FROM orders GROUP BY m ORDER BY m"}).json()
    assert wrong["correct"] is False and "values" in wrong["message"]
    hint = c.post("/api/missions/ecommerce-revenue/tasks/monthly-revenue/hint").json()
    assert len(hint["hints"]) == 1 and hint["remaining"] == 2
    for t in REV["tasks"]:
        r = c.post(f"/api/missions/ecommerce-revenue/tasks/{t['id']}/run", json={"sql": t["reference_sql"]}).json()
        assert r["correct"], t["id"]
    findings = "Revenue fell sharply in Q4 (October to December) after peaking in August. Cancellations rose in the last quarter. The decline is across all categories. I recommend we investigate cancellations and launch a win-back campaign."
    report = c.post("/api/missions/ecommerce-revenue/submit", json={"findings": findings}).json()
    assert report["passed"] and report["scores"]["correctness"] == 100
    assert report["feedback_mode"] == "rubric" and report["reward"]["xp"] == REV["rewards"]["xp"]
    assert not report["missing_insights"]
    # Resubmitting the same mission never grants a second reward.
    c.post("/api/missions/ecommerce-revenue/restart")
    again = c.post("/api/missions/ecommerce-revenue/submit", json={"findings": findings}).json()
    assert again["reward"] is None
    pending = c.get("/api/rewards/pending").json()
    assert len(pending) == 1
    claimed = c.post("/api/rewards/claim", json={"ids": [pending[0]["id"]]}).json()
    assert len(claimed) == 1 and c.get("/api/rewards/pending").json() == []


def test_unattempted_submission_fails_without_reward(client_factory):
    c = client_factory()
    register(c, "lazy@example.com")
    report = c.post("/api/missions/payment-failures/submit", json={"findings": "No idea."}).json()
    assert report["passed"] is False and report["reward"] is None and report["scores"]["correctness"] == 0


def test_generated_missions_are_private_and_validated(client_factory):
    a, b = client_factory(), client_factory()
    register(a, "gen-a@example.com")
    register(b, "gen-b@example.com")
    gen = a.post("/api/missions/generate", json={"focus": "JOIN", "difficulty": "Intermediate"}).json()
    assert gen["source"] == "template"  # no AI key in tests: labelled template mode
    detail = a.get(f"/api/missions/{gen['mission_id']}").json()
    assert len(detail["mission"]["tasks"]) == 3
    assert b.get(f"/api/missions/{gen['mission_id']}").status_code == 404
    assert gen["mission_id"] not in [m["mission_id"] for m in b.get("/api/missions").json()]
