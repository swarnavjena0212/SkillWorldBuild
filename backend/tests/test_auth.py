from sqlalchemy import select

from app.db import SessionLocal
from app.models import User
from app.security import COOKIE_NAME, hash_password, verify_password

from .conftest import attempt, register


def test_password_hashing_never_stores_plaintext():
    h = hash_password("sprint2026")
    assert h.startswith("scrypt$") and "sprint2026" not in h
    assert verify_password("sprint2026", h)
    assert not verify_password("wrong-password1", h)
    assert hash_password("sprint2026") != h  # unique salt


def test_register_login_logout_flow(client_factory):
    c = client_factory()
    user = register(c, "flow@example.test", "Flow Tester")
    assert c.cookies.get(COOKIE_NAME)
    with SessionLocal() as db:
        stored = db.scalar(select(User).where(User.email == "flow@example.test"))
        assert stored.password_hash != "sprint2026"
    assert c.get("/api/auth/me").json()["id"] == user["id"]
    assert c.get("/api/profile").json()["onboarding_step"] == "avatar"

    c.post("/api/auth/logout")
    c.cookies.clear()
    assert c.get("/api/auth/me").status_code == 401

    bad = c.post("/api/auth/login", json={"email": "flow@example.test", "password": "nope12345"})
    assert bad.status_code == 401
    good = c.post("/api/auth/login", json={"email": "FLOW@example.test", "password": "sprint2026", "remember": True})
    assert good.status_code == 200


def test_registration_validation(client_factory):
    c = client_factory()
    weak = c.post("/api/auth/register", json={"display_name": "A B", "email": "weak@example.test", "password": "password", "accepted_terms": True})
    assert weak.status_code == 422
    no_terms = c.post("/api/auth/register", json={"display_name": "A B", "email": "terms@example.test", "password": "sprint2026", "accepted_terms": False})
    assert no_terms.status_code == 422
    register(c, "dupe@example.test")
    dupe = client_factory().post("/api/auth/register", json={"display_name": "Again", "email": "dupe@example.test", "password": "sprint2026", "accepted_terms": True})
    assert dupe.status_code == 409


def test_mentor_endpoints_require_auth(client_factory):
    c = client_factory()
    for method, path in [("get", "/api/mentor/progress"), ("get", "/api/mentor/recommendations"), ("get", "/api/mentor/context"), ("delete", "/api/mentor/context")]:
        assert getattr(c, method)(path).status_code == 401
    assert c.post("/api/mentor/chat", json={"message": "hi"}).status_code == 401


def test_user_data_isolation(client_factory):
    a, b = client_factory(), client_factory()
    register(a, "alice@example.test", "Alice")
    register(b, "bob@example.test", "Bob")
    a.post("/api/learning/events", json=[attempt("j1", "INNER JOIN", "joins", True)] * 3)
    assert a.get("/api/mentor/progress").json()["summary"]["attempts"] == 3
    assert b.get("/api/mentor/progress").json()["summary"]["attempts"] == 0


def test_privacy_controls_pause_and_clear(client_factory):
    c = client_factory()
    register(c, "privacy@example.test")
    c.post("/api/learning/events", json=[attempt("f1", "SELECT columns", "fundamentals", True)])
    assert c.put("/api/mentor/tracking", json={"paused": True}).json()["tracking_paused"] is True
    assert c.post("/api/learning/events", json=[attempt("f2", "SELECT *", "fundamentals", True)]).json()["paused"] is True
    assert c.get("/api/mentor/progress").json()["summary"]["attempts"] == 1
    deleted = c.delete("/api/mentor/context").json()["deleted"]
    assert deleted["learning_events"] == 1
    assert c.get("/api/mentor/progress").json()["summary"]["attempts"] == 0
