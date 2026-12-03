"""Runtime configuration. Every secret comes from the environment; nothing is hard-coded."""

from __future__ import annotations

import os
import secrets
from dataclasses import dataclass, field
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _load_dotenv() -> None:
    """Minimal .env loader so `backend/.env` works without extra dependencies."""
    env_file = BASE_DIR / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def _auth_secret() -> str:
    """Use AUTH_SECRET when set. In development, persist a random secret so sessions survive restarts."""
    secret = os.getenv("AUTH_SECRET")
    if secret:
        return secret
    dev_file = BASE_DIR / ".dev_secret"
    if dev_file.exists():
        return dev_file.read_text(encoding="utf-8").strip()
    secret = secrets.token_urlsafe(48)
    dev_file.write_text(secret, encoding="utf-8")
    return secret


_load_dotenv()


@dataclass(frozen=True)
class Settings:
    environment: str = field(default_factory=lambda: os.getenv("ENVIRONMENT", "development"))
    database_url: str = field(default_factory=lambda: os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'skillsprint.db').as_posix()}"))
    auth_secret: str = field(default_factory=_auth_secret)
    session_hours: int = field(default_factory=lambda: int(os.getenv("SESSION_HOURS", "24")))
    remember_days: int = field(default_factory=lambda: int(os.getenv("REMEMBER_DAYS", "30")))
    allow_demo_login: bool = field(default_factory=lambda: _env_bool("ALLOW_DEMO_LOGIN", True))
    # Comma-separated emails promoted to the admin role at sign-in. Roles are never set from the browser.
    admin_emails: frozenset = field(default_factory=lambda: frozenset(e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()))
    # Development creates missing tables on startup. Production should set this to false and run
    # `alembic upgrade head` (see backend/migrations) so schema changes are versioned and reversible.
    auto_create_tables: bool = field(default_factory=lambda: _env_bool("AUTO_CREATE_TABLES", True))

    # LLM (Claude via the official Anthropic SDK). Absent key => clearly labelled offline mode.
    anthropic_api_key: str | None = field(default_factory=lambda: os.getenv("ANTHROPIC_API_KEY") or None)
    mentor_model: str = field(default_factory=lambda: os.getenv("MENTOR_MODEL", "claude-opus-5-5"))
    mentor_effort: str = field(default_factory=lambda: os.getenv("MENTOR_EFFORT", "medium"))

    # Embeddings: "hashing" (local, dependency-free, development quality) or "voyage".
    embeddings_provider: str = field(default_factory=lambda: os.getenv("EMBEDDINGS_PROVIDER", "hashing"))
    embedding_dim: int = field(default_factory=lambda: int(os.getenv("EMBEDDING_DIM", "384")))
    voyage_api_key: str | None = field(default_factory=lambda: os.getenv("VOYAGE_API_KEY") or None)
    voyage_model: str = field(default_factory=lambda: os.getenv("VOYAGE_MODEL", "voyage-3-lite"))

    # Avatar generation: "none" keeps photos unprocessed; "http" posts to a configured image service.
    avatar_provider: str = field(default_factory=lambda: os.getenv("AVATAR_PROVIDER", "none"))
    avatar_api_url: str | None = field(default_factory=lambda: os.getenv("AVATAR_API_URL") or None)
    avatar_api_key: str | None = field(default_factory=lambda: os.getenv("AVATAR_API_KEY") or None)

    knowledge_dir: Path = BASE_DIR / "knowledge"

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgres")

    @property
    def secure_cookies(self) -> bool:
        return self.environment == "production"

    @property
    def llm_enabled(self) -> bool:
        return bool(self.anthropic_api_key)


settings = Settings()

# LangSmith tracing is opt-in: setting LANGSMITH_TRACING=true and LANGSMITH_API_KEY makes LangGraph
# emit traces for every mentor run (see README). Nothing to configure in code beyond the project name.
os.environ.setdefault("LANGSMITH_PROJECT", "skillsprint-mentor")
