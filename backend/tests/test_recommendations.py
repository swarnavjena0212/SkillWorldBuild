from .conftest import attempt, register


def _recs(c):
    return c.get("/api/mentor/recommendations").json()


def test_repeated_join_errors_recommend_join_revision(client_factory):
    c = client_factory()
    register(c, "joins@example.test")
    events = [attempt(cid, "SELECT columns", "fundamentals", True) for cid in ("f1", "f2", "f3")]
    events += [attempt("j1", "INNER JOIN", "joins", False, ["Matches on customer_id"])] * 3 + [attempt("j1", "INNER JOIN", "joins", True)]
    c.post("/api/learning/events", json=events)
    recs = _recs(c)
    assert recs[0]["kind"] == "revise" and "INNER JOIN" in recs[0]["title"]
    assert "Matches on customer_id" in recs[0]["reason"]
    assert recs[0]["action_href"].startswith("/practice/")
    progress = c.get("/api/mentor/progress").json()
    assert progress["needs_improvement"][0]["concept"] == "INNER JOIN"


def test_success_in_basics_recommends_next_topic(client_factory):
    c = client_factory()
    register(c, "basics@example.test")
    ids = [("f1", "SELECT columns", "fundamentals"), ("f2", "SELECT *", "fundamentals"), ("f3", "Aliases", "fundamentals"), ("w1", "WHERE", "filtering"), ("w2", "ORDER BY", "filtering")]
    c.post("/api/learning/events", json=[attempt(*i, True) for i in ids])
    kinds = {r["kind"]: r for r in _recs(c)}
    assert "next_topic" in kinds or "challenge" in kinds
    assert all(r["reason"] for r in _recs(c))


def test_completed_project_recommends_skillproof(client_factory):
    c = client_factory()
    register(c, "project@example.test")
    c.post("/api/learning/events", json=[{"type": "project_submission", "payload": {"projectId": "retail-performance", "title": "Retail Business Performance Analysis", "score": 92, "passed": True}}])
    assert any(r["kind"] == "skillproof" for r in _recs(c))


def test_new_learner_gets_a_starting_point(client_factory):
    c = client_factory()
    register(c, "new@example.test")
    recs = _recs(c)
    assert recs[0]["action_href"] == "/practice/f1"
