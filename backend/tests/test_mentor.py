import json
from types import SimpleNamespace

from app.db import SessionLocal
from app.mentor.graph import OFFLINE_NOTICE, classify_rules, run_mentor
from app.mentor.llm import MentorLLM
from app.models import User

from .conftest import attempt, register


def test_rule_router_covers_example_questions():
    cases = {
        "Where is SQL used in the industry?": "industry",
        "How does Python help in data analytics?": "industry",
        "What should I learn after SQL?": "learning",
        "What kind of projects can I build with these skills?": "project",
        "How can I demonstrate my skills in an interview?": "industry",
        "Why am I struggling with subqueries?": "performance",
        "Can you give me a real-world business problem to solve?": "project",
    }
    for q, expected in cases.items():
        assert classify_rules(q)["question_type"] == expected, q


def test_offline_chat_is_clearly_labelled_and_sourced(client_factory):
    c = client_factory()
    register(c, "offline@example.test")
    c.post("/api/learning/events", json=[attempt("j1", "INNER JOIN", "joins", True)] * 2)
    r = c.post("/api/mentor/chat", json={"message": "I have been learning SQL for two weeks. How will it help me in the industry?"})
    body = r.json()
    assert r.status_code == 200
    assert body["mode"] == "offline" and body["notice"] == OFFLINE_NOTICE
    assert body["question_type"] == "industry"
    assert body["sources"] and body["sources"][0]["source"] == "SkillSprint curated guide"
    assert "[S1]" in body["content"]
    history = c.get("/api/mentor/history").json()
    assert [m["role"] for m in history] == ["user", "assistant"]


def test_performance_question_uses_learner_data(client_factory):
    c = client_factory()
    register(c, "struggle@example.test")
    c.post("/api/learning/events", json=[attempt("s1", "Scalar subquery", "subqueries", False, ["Uses a subquery"])] * 3)
    body = c.post("/api/mentor/chat", json={"message": "Why am I struggling with subqueries?"}).json()
    assert body["question_type"] == "performance"
    assert "Scalar subquery" in body["content"]
    assert body["recommendations"][0]["kind"] == "revise"


class _FakeMessages:
    """Stands in for client.beta.messages so the LLM path is tested without a real API key."""

    def __init__(self):
        self.calls = []

    def create(self, **kwargs):
        self.calls.append(kwargs)
        fmt = kwargs.get("output_config", {}).get("format")
        text = json.dumps({"question_type": "industry", "topics": ["industry-applications"], "reason": "asks about industry"}) if fmt else "E-commerce teams use joins and aggregations to rank customers [S1]."
        return SimpleNamespace(stop_reason="end_turn", content=[SimpleNamespace(type="text", text=text)])


def test_llm_path_grounds_answer_in_context_and_sources(client_factory):
    c = client_factory()
    register(c, "llm@example.test", "Llm Learner")
    c.post("/api/learning/events", json=[attempt("a1", "GROUP BY", "aggregations", True)])
    fake = _FakeMessages()
    llm = MentorLLM(client=SimpleNamespace(beta=SimpleNamespace(messages=fake)), model="claude-opus-5-5")
    with SessionLocal() as db:
        user = db.query(User).filter_by(email="llm@example.test").one()
        result = run_mentor(db, user, "Where is SQL used in the industry?", [], llm)
    assert result["mode"] == "llm" and result["notice"] is None
    answer_call = fake.calls[-1]
    prompt = answer_call["messages"][-1]["content"]
    assert "LEARNER CONTEXT" in prompt and "GROUP BY" in prompt and "[S1]" in prompt
    assert answer_call["fallbacks"] == "default"
    assert "cannot change XP" in answer_call["system"]
