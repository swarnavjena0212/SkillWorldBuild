"""Persistent game world: the player's XP, resources, house, streak and league state, saved per user.

The game rules still run in the browser (a documented risk), but the world is now stored in the
database instead of only in browser storage, so it survives cleared storage and follows the player
across devices. Saves use optimistic concurrency: a write must name the revision it was based on,
so an old tab can never silently overwrite newer progress.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import User
from ..models_ecosystem import GameState
from ..security import get_current_user

router = APIRouter(prefix="/api/game", tags=["game"])

STATE_VERSION = 2
MAX_BYTES = 256 * 1024
ALLOWED_KEYS = {"version", "onboarded", "profile", "xp", "resources", "streak", "buildings", "world", "wardDays", "learning", "league", "projects", "badges", "activity", "notifications", "waitlist", "xpByDay"}
REQUIRED_KEYS = {"version", "xp", "resources", "buildings", "league"}


def _validate(state: dict) -> dict:
    if state.get("version") != STATE_VERSION:
        raise HTTPException(422, "Unsupported game state version.")
    missing = REQUIRED_KEYS - state.keys()
    if missing:
        raise HTTPException(422, f"Game state is missing: {', '.join(sorted(missing))}.")
    clean = {k: v for k, v in state.items() if k in ALLOWED_KEYS}  # auth/session fields are never stored
    if not isinstance(clean["xp"], (int, float)) or clean["xp"] < 0:
        raise HTTPException(422, "XP must be a non-negative number.")
    res = clean["resources"]
    if not isinstance(res, dict) or any(not isinstance(v, (int, float)) or v < 0 for v in res.values()):
        raise HTTPException(422, "Resources must be non-negative numbers.")
    if len(json.dumps(clean)) > MAX_BYTES:
        raise HTTPException(413, "Game state is too large.")
    return clean


def _out(gs: GameState) -> dict:
    return {"state": gs.data, "revision": gs.revision, "updated_at": gs.updated_at.isoformat()}


@router.get("/state")
def get_state(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    gs = db.get(GameState, user.id)
    return _out(gs) if gs else {"state": None, "revision": 0, "updated_at": None}


class SaveIn(BaseModel):
    state: dict
    base_revision: int = Field(ge=0)


@router.put("/state")
def save_state(body: SaveIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    clean = _validate(body.state)
    gs = db.get(GameState, user.id)
    current = gs.revision if gs else 0
    if body.base_revision != current:
        # Another tab or device saved newer progress; the client should adopt it.
        raise HTTPException(409, "Your world was updated elsewhere. Loading the latest version.")
    if gs is None:
        gs = GameState(user_id=user.id, data=clean, revision=1)
        db.add(gs)
    else:
        gs.data = clean
        gs.revision = current + 1
        gs.updated_at = datetime.now(timezone.utc)
    db.commit()
    return _out(gs)
