"""Career Cards: achievement cards earned from verified evidence, linked to opportunities.

Mapping to the spec's table list (equivalent models are combined where that keeps data simple):
- career_card_requirements  -> `career_cards.requirements` (JSON rules, admin-editable)
- opportunity_requirements  -> `opportunities.eligibility_rules` (JSON) + `opportunity_cards`
- employer_opportunities    -> `opportunities.employer_id`
- public_card_verifications -> `user_career_cards.public_reference` + `is_public`
Everything else has a table of the same name. Rewards and eligibility are decided only by the
deterministic engine in app/career_cards/engine.py; users can never write these rows directly.
"""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base
from .models import _now, _uuid


class CareerCard(Base):
    __tablename__ = "career_cards"
    id: Mapped[str] = mapped_column(String(60), primary_key=True)  # slug, e.g. "sql-master"
    title: Mapped[str] = mapped_column(String(80))
    description: Mapped[str] = mapped_column(Text)
    category: Mapped[str] = mapped_column(String(16))  # skill | opportunity | excellence
    tier: Mapped[str] = mapped_column(String(16))  # silver | gold | platinum | diamond
    skill_category: Mapped[str] = mapped_column(String(40))
    card_design: Mapped[dict] = mapped_column(JSON, default=dict)  # motif, accent
    requirements: Mapped[list] = mapped_column(JSON, default=list)  # [{metric, op, value, label}]
    unlock_mode: Mapped[str] = mapped_column(String(8), default="auto")  # auto | claim
    validity_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    reward: Mapped[dict | None] = mapped_column(JSON, nullable=True)  # one-time ledger reward
    issuer_type: Mapped[str] = mapped_column(String(16), default="skillsprint")  # skillsprint | employer
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class UserCareerCard(Base):
    """A card issued to (or claimable by) one user. One row per user and card: no duplicates."""

    __tablename__ = "user_career_cards"
    __table_args__ = (UniqueConstraint("user_id", "career_card_id", name="uq_user_career_card"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    career_card_id: Mapped[str] = mapped_column(ForeignKey("career_cards.id", ondelete="CASCADE"), index=True)
    public_reference: Mapped[str] = mapped_column(String(24), unique=True, index=True)  # random, not an internal id
    status: Mapped[str] = mapped_column(String(16), default="unlocked")  # claimable | unlocked | expired | revoked
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    seen: Mapped[bool] = mapped_column(Boolean, default=False)  # unlock reveal shown
    unlocked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CareerCardEvidence(Base):
    """Snapshot of each requirement at issue time, so a card can always explain why it was earned."""

    __tablename__ = "career_card_evidence"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_card_id: Mapped[str] = mapped_column(ForeignKey("user_career_cards.id", ondelete="CASCADE"), index=True)
    label: Mapped[str] = mapped_column(String(160))
    value: Mapped[str] = mapped_column(String(80))
    source: Mapped[str] = mapped_column(String(80))  # e.g. "Server-graded practice", "Mission report"
    public: Mapped[bool] = mapped_column(Boolean, default=True)  # safe to show on verification pages


class EmployerProfile(Base):
    __tablename__ = "employer_profiles"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(120))
    website: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str] = mapped_column(Text, default="")
    verified: Mapped[bool] = mapped_column(Boolean, default=False)  # only verified employers show a real identity
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class EmployerMember(Base):
    __tablename__ = "employer_members"
    __table_args__ = (UniqueConstraint("employer_id", "user_id", name="uq_employer_member"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    employer_id: Mapped[str] = mapped_column(ForeignKey("employer_profiles.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Opportunity(Base):
    __tablename__ = "opportunities"
    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    employer_id: Mapped[str | None] = mapped_column(ForeignKey("employer_profiles.id", ondelete="SET NULL"), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text)
    opportunity_type: Mapped[str] = mapped_column(String(24))  # internship | full_time | interview | mentorship | project | challenge
    role: Mapped[str] = mapped_column(String(80), default="")
    skill_category: Mapped[str] = mapped_column(String(40), default="sql")
    location: Mapped[str] = mapped_column(String(80), default="")
    work_mode: Mapped[str] = mapped_column(String(12), default="remote")  # remote | hybrid | onsite
    duration: Mapped[str] = mapped_column(String(40), default="")
    experience_level: Mapped[str] = mapped_column(String(16), default="entry")
    compensation_details: Mapped[str | None] = mapped_column(String(120), nullable=True)
    positions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    required_skills: Mapped[list] = mapped_column(JSON, default=list)
    eligibility_rules: Mapped[list] = mapped_column(JSON, default=list)
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    mission_id: Mapped[str | None] = mapped_column(String(80), nullable=True)  # sponsored challenge mission
    status: Mapped[str] = mapped_column(String(12), default="open")  # draft | open | closed
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class OpportunityCard(Base):
    """Which Career Cards make a learner eligible for an opportunity (any one of them)."""

    __tablename__ = "opportunity_cards"
    __table_args__ = (UniqueConstraint("opportunity_id", "career_card_id", name="uq_opportunity_card"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    opportunity_id: Mapped[str] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), index=True)
    career_card_id: Mapped[str] = mapped_column(ForeignKey("career_cards.id", ondelete="CASCADE"), index=True)


class Application(Base):
    __tablename__ = "applications"
    __table_args__ = (UniqueConstraint("user_id", "opportunity_id", name="uq_application"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    opportunity_id: Mapped[str] = mapped_column(ForeignKey("opportunities.id", ondelete="CASCADE"), index=True)
    career_card_id: Mapped[str | None] = mapped_column(ForeignKey("career_cards.id", ondelete="SET NULL"), nullable=True)
    skillproof_reference: Mapped[str | None] = mapped_column(String(32), nullable=True)  # public handle, never an id
    share: Mapped[dict] = mapped_column(JSON, default=dict)  # which items the learner chose to share
    shared_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)  # exactly what the employer sees
    application_status: Mapped[str] = mapped_column(String(24), default="application_draft")
    consent_timestamp: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, onupdate=_now)


class ApplicationStatusHistory(Base):
    __tablename__ = "application_status_history"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    application_id: Mapped[str] = mapped_column(ForeignKey("applications.id", ondelete="CASCADE"), index=True)
    status: Mapped[str] = mapped_column(String(24))
    actor_role: Mapped[str] = mapped_column(String(16))  # learner | employer | admin | system
    note: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class EmployerChallenge(Base):
    __tablename__ = "employer_challenges"
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    employer_id: Mapped[str] = mapped_column(ForeignKey("employer_profiles.id", ondelete="CASCADE"), index=True)
    opportunity_id: Mapped[str | None] = mapped_column(ForeignKey("opportunities.id", ondelete="SET NULL"), nullable=True)
    mission_id: Mapped[str] = mapped_column(String(80))  # objective SkillSprint evaluation uses this mission
    title: Mapped[str] = mapped_column(String(120))
    brief: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(12), default="published")  # draft | published | closed
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class EmployerChallengeSubmission(Base):
    __tablename__ = "employer_challenge_submissions"
    __table_args__ = (UniqueConstraint("challenge_id", "user_id", name="uq_challenge_submission"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    challenge_id: Mapped[str] = mapped_column(ForeignKey("employer_challenges.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    mission_evaluation_id: Mapped[str] = mapped_column(String(32))
    skillsprint_score: Mapped[int] = mapped_column(Integer)  # objective SkillSprint evaluation
    shared_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    employer_status: Mapped[str] = mapped_column(String(16), default="submitted")  # submitted | reviewed | invited | not_progressed
    employer_note: Mapped[str] = mapped_column(String(500), default="")  # employer evaluation, separate from ours
    consent_timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CareerNotification(Base):
    __tablename__ = "career_notifications"
    __table_args__ = (UniqueConstraint("user_id", "kind", "ref", name="uq_career_notification"),)  # no repeats
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(32))  # card_unlocked | eligible | new_opportunity | deadline | status | interview | challenge
    ref: Mapped[str] = mapped_column(String(120))
    title: Mapped[str] = mapped_column(String(160))
    body: Mapped[str] = mapped_column(String(400), default="")
    href: Mapped[str] = mapped_column(String(200), default="/career-cards")
    delivered: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class NotificationPreference(Base):
    __tablename__ = "notification_preferences"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    prefs: Mapped[dict] = mapped_column(JSON, default=dict)


class AuditLog(Base):
    __tablename__ = "audit_log"
    __table_args__ = (Index("ix_audit_subject", "subject_user_id", "created_at"),)
    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=_uuid)
    actor_id: Mapped[str | None] = mapped_column(String(32), nullable=True)  # None = system
    actor_role: Mapped[str] = mapped_column(String(16))
    subject_user_id: Mapped[str | None] = mapped_column(String(32), nullable=True)
    action: Mapped[str] = mapped_column(String(40))
    entity: Mapped[str] = mapped_column(String(40))
    entity_id: Mapped[str] = mapped_column(String(80))
    detail: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now, index=True)
