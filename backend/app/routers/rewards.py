"""Reward ledger endpoints: the browser applies server-decided rewards to the player's world once."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import rewards
from ..db import get_db
from ..models import User
from ..security import get_current_user

router = APIRouter(prefix="/api/rewards", tags=["rewards"])


@router.get("/pending")
def pending(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return [rewards.to_dict(g) for g in rewards.pending(db, user.id)]


class ClaimIn(BaseModel):
    ids: list[str] = Field(max_length=50)


@router.post("/claim")
def claim(body: ClaimIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[dict]:
    return [rewards.to_dict(g) for g in rewards.claim(db, user.id, body.ids)]
