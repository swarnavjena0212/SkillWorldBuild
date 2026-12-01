"""Request and response models."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]{2,}$")


def _email(v: str) -> str:
    v = v.strip().lower()
    if not EMAIL_RE.match(v) or len(v) > 255:
        raise ValueError("Enter a valid email address")
    return v


class RegisterIn(BaseModel):
    display_name: str = Field(min_length=2, max_length=40)
    email: str
    password: str = Field(min_length=8, max_length=128)
    accepted_terms: bool

    _norm_email = field_validator("email")(_email)

    @field_validator("display_name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = " ".join(v.split())
        if len(v) < 2:
            raise ValueError("Display name is too short")
        return v

    @field_validator("password")
    @classmethod
    def _strength(cls, v: str) -> str:
        if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
            raise ValueError("Use at least one letter and one number")
        return v

    @field_validator("accepted_terms")
    @classmethod
    def _terms(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Please accept the Terms and Privacy Policy")
        return v


class LoginIn(BaseModel):
    email: str
    password: str = Field(min_length=1, max_length=128)
    remember: bool = False

    _norm_email = field_validator("email")(_email)


class ForgotIn(BaseModel):
    email: str
    _norm_email = field_validator("email")(_email)


class EventIn(BaseModel):
    type: Literal["challenge_attempt", "challenge_skipped", "project_submission", "history_summary"]
    payload: dict[str, Any] = Field(default_factory=dict)
    occurred_at: datetime | None = None


class DemoIn(BaseModel):
    persona: Literal["consistent", "moderate", "inconsistent"]
    display_name: str = Field(min_length=2, max_length=40)
    profile: dict[str, Any] = Field(default_factory=dict)
    events: list[EventIn] = Field(default_factory=list, max_length=500)


class UserOut(BaseModel):
    id: str
    email: str
    display_name: str
    is_demo: bool


class ProfileOut(BaseModel):
    avatar: dict | None
    skills: list[str]
    experience: str | None
    goal: str | None
    daily_minutes: int | None
    onboarding_step: str
    tracking_paused: bool


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, min_length=2, max_length=40)
    avatar: dict | None = None
    skills: list[str] | None = Field(default=None, max_length=20)
    experience: Literal["Beginner", "Intermediate", "Advanced"] | None = None
    goal: Literal["improve", "career", "projects", "explore"] | None = None
    daily_minutes: int | None = Field(default=None, ge=5, le=120)
    onboarding_step: Literal["avatar", "preferences", "done"] | None = None
    tracking_paused: bool | None = None

    @field_validator("avatar")
    @classmethod
    def _avatar_size(cls, v: dict | None) -> dict | None:
        # Avatars are small configs (or one generated illustration), never raw photos.
        if v is not None and len(str(v)) > 400_000:
            raise ValueError("Avatar data is too large")
        return v


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    language: str | None = Field(default=None, max_length=16)  # voice/reply language preference id


class FeedbackIn(BaseModel):
    message_id: str | None = None
    recommendation_id: str | None = None
    rating: Literal[1, -1]
    comment: str | None = Field(default=None, max_length=1000)
