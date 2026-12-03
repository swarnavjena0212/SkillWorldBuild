import os
import sys
import tempfile
from pathlib import Path

# Isolated database and settings for every test run; must be set before the app is imported.
_tmp = tempfile.mkdtemp(prefix="skillsprint-test-")
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp, 'test.db').as_posix()}"
os.environ["AUTH_SECRET"] = "test-secret-not-for-production-use-only-0123456789"
os.environ.pop("ANTHROPIC_API_KEY", None)
os.environ["EMBEDDINGS_PROVIDER"] = "hashing"
os.environ["ADMIN_EMAILS"] = "career-admin@example.com"
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402


@pytest.fixture(scope="session")
def client_factory():
    def make() -> TestClient:
        return TestClient(app)

    with TestClient(app):  # runs startup (init_db + knowledge ingestion) once
        yield make


def register(client: TestClient, email: str, name: str = "Test Learner", password: str = "sprint2026") -> dict:
    r = client.post("/api/auth/register", json={"display_name": name, "email": email, "password": password, "accepted_terms": True})
    assert r.status_code == 201, r.text
    return r.json()


def attempt(cid: str, concept: str, path: str, correct: bool, failed: list[str] | None = None) -> dict:
    return {"type": "challenge_attempt", "payload": {"challengeId": cid, "title": cid, "skill": "sql", "pathId": path, "concept": concept, "correct": correct, "failedChecks": failed or [], "hintsUsed": 0}}
