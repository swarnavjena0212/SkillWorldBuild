"""Authentication: register, login, logout, session, demo players and password reset requests."""

from __future__ import annotations

import logging
import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import LearningEvent, Profile, User
from ..schemas import DemoIn, ForgotIn, LoginIn, RegisterIn, UserOut
from ..security import COOKIE_NAME, create_session_token, get_current_user, hash_password, login_limiter, verify_password
from .learning import store_events

log = logging.getLogger("skillsprint.auth")
router = APIRouter(prefix="/api/auth", tags=["auth"])


def _set_session(response: Response, user_id: str, remember: bool) -> None:
    token, max_age = create_session_token(user_id, remember)
    response.set_cookie(
        COOKIE_NAME,
        token,
        max_age=max_age if remember else None,  # session cookie unless "remember me"
        httponly=True,
        secure=settings.secure_cookies,
        samesite="lax",
        path="/",
    )


def _out(user: User) -> UserOut:
    return UserOut(id=user.id, email=user.email, display_name=user.display_name, is_demo=user.is_demo)


@router.post("/register", response_model=UserOut, status_code=201)
def register(body: RegisterIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    if db.scalar(select(User).where(User.email == body.email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(email=body.email, display_name=body.display_name, password_hash=hash_password(body.password))
    db.add(user)
    db.flush()
    db.add(Profile(user_id=user.id, onboarding_step="avatar"))
    db.commit()
    _set_session(response, user.id, remember=False)
    return _out(user)


@router.post("/login", response_model=UserOut)
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)) -> UserOut:
    key = f"{request.client.host if request.client else 'unknown'}:{body.email}"
    if login_limiter.blocked(key):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, "Too many attempts. Please wait a few minutes and try again.")
    user = db.scalar(select(User).where(User.email == body.email))
    if not user or user.is_demo or not verify_password(body.password, user.password_hash):
        login_limiter.fail(key)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email or password is incorrect")
    login_limiter.reset(key)
    _set_session(response, user.id, remember=body.remember)
    return _out(user)


@router.post("/logout", status_code=204)
def logout(response: Response) -> Response:
    response.delete_cookie(COOKIE_NAME, path="/")
    response.status_code = 204
    return response


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return _out(user)


@router.post("/forgot-password", status_code=202)
def forgot_password(body: ForgotIn) -> dict:
    # Same response whether or not the account exists, so emails can't be enumerated.
    log.info("Password reset requested. No email provider is configured, so nothing was sent.")
    return {"message": "If an account exists for that email, a reset link will be sent once email delivery is configured."}


@router.post("/demo", response_model=UserOut)
def demo_login(body: DemoIn, response: Response, db: Session = Depends(get_db)) -> UserOut:
    """Signs into a sandboxed demo account and reseeds its learning history from the chosen persona."""
    if not settings.allow_demo_login:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Demo accounts are disabled")
    email = f"demo-{body.persona}@skillsprint.demo"
    user = db.scalar(select(User).where(User.email == email))
    if not user:
        # Random unusable password: demo accounts can only be entered through this endpoint.
        user = User(email=email, display_name=body.display_name, password_hash=hash_password(secrets.token_urlsafe(32)), is_demo=True)
        db.add(user)
        db.flush()
    user.display_name = body.display_name
    profile = db.get(Profile, user.id) or Profile(user_id=user.id)
    db.add(profile)
    profile.avatar = body.profile.get("avatar")
    profile.skills = body.profile.get("skills", ["sql"])
    profile.experience = body.profile.get("experience")
    profile.goal = body.profile.get("goal", "career")
    profile.daily_minutes = body.profile.get("daily_minutes")
    profile.onboarding_step = "done"
    profile.tracking_paused = False
    db.execute(delete(LearningEvent).where(LearningEvent.user_id == user.id))
    store_events(db, user.id, body.events)
    db.commit()
    _set_session(response, user.id, remember=False)
    return _out(user)
