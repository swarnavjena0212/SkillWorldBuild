"""FastAPI application entry point.

Run locally:  uvicorn app.main:app --reload --port 8000   (from the backend/ folder)
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from .config import settings
from .db import SessionLocal, init_db
from .rag.embeddings import get_embedder
from .rag.ingest import ingest
from .missions.service import sync_catalog
from .career_cards.catalog import seed as seed_career_cards
from .routers import auth, avatar, career_admin, career_cards, ecosystem, game, learning, mentor, missions, practice, rewards, voice
from .sandbox.dataset import ensure_dataset
from .sandbox.practice import ensure_practice_dataset
from .voice.voice_config import voice_settings

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with SessionLocal() as db:
        ingest(db)  # no-op when the stored knowledge base already matches the documents on disk
        sync_catalog(db)
        seed_career_cards(db)  # inserts the initial cards and DEMO opportunities only if missing
    ensure_dataset()
    ensure_practice_dataset()
    yield


app = FastAPI(title="SkillSprint API", version="0.3.0", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(learning.router)
app.include_router(mentor.router)
app.include_router(avatar.router)
app.include_router(voice.router)
app.include_router(voice.mentor_voice)
app.include_router(missions.router)
app.include_router(rewards.router)
app.include_router(ecosystem.router)
app.include_router(practice.router)
app.include_router(game.router)
app.include_router(career_cards.router)
app.include_router(career_admin.employer)
app.include_router(career_admin.admin)


@app.get("/api/health")
def health() -> dict:
    return {
        "status": "ok",
        "llm": f"claude ({settings.mentor_model})" if settings.llm_enabled else "offline (no ANTHROPIC_API_KEY)",
        "embeddings": get_embedder().name,
        "database": "postgresql+pgvector" if settings.is_postgres else "sqlite (development)",
        "voice": "gnani" if voice_settings.configured else ("disabled" if not voice_settings.enabled else "not configured"),
        "avatar_generation": "configured" if settings.avatar_provider == "http" and settings.avatar_api_url else "not configured",
    }
