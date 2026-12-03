"""Career notifications (deduplicated, preference-aware) and the audit log.

A notification is keyed by (user, kind, ref), so the same event can never notify twice. The
learner's preferences decide which kinds are created at all. Audit rows record who changed what;
they are written for every unlock, claim, application status change and admin action.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models_career import AuditLog, CareerNotification, NotificationPreference

KINDS = {
    "card_unlocked": "A Career Card is unlocked",
    "eligible": "You become eligible for a card",
    "new_opportunity": "A new opportunity matches your cards",
    "deadline": "An application deadline is close",
    "status": "Your application status changes",
    "challenge": "A sponsored challenge is published",
}


def preferences(db: Session, user_id: str) -> dict:
    row = db.get(NotificationPreference, user_id)
    stored = (row.prefs if row else None) or {}
    return {k: bool(stored.get(k, True)) for k in KINDS}


def set_preferences(db: Session, user_id: str, prefs: dict) -> dict:
    row = db.get(NotificationPreference, user_id)
    clean = {k: bool(prefs.get(k, True)) for k in KINDS}
    if row is None:
        db.add(NotificationPreference(user_id=user_id, prefs=clean))
    else:
        row.prefs = clean
    db.commit()
    return clean


def notify(db: Session, user_id: str, kind: str, ref: str, title: str, body: str = "", href: str = "/career-cards") -> bool:
    if not preferences(db, user_id).get(kind, True):
        return False
    exists = db.scalar(select(CareerNotification.id).where(CareerNotification.user_id == user_id, CareerNotification.kind == kind, CareerNotification.ref == ref))
    if exists:
        return False
    db.add(CareerNotification(user_id=user_id, kind=kind, ref=ref[:120], title=title[:160], body=body[:400], href=href[:200]))
    return True


def pending(db: Session, user_id: str) -> list[dict]:
    rows = db.scalars(select(CareerNotification).where(CareerNotification.user_id == user_id, CareerNotification.delivered.is_(False)).order_by(CareerNotification.created_at))
    return [{"id": n.id, "kind": n.kind, "title": n.title, "body": n.body, "href": n.href, "at": n.created_at.isoformat()} for n in rows]


def mark_delivered(db: Session, user_id: str, ids: list[str]) -> int:
    rows = list(db.scalars(select(CareerNotification).where(CareerNotification.user_id == user_id, CareerNotification.id.in_(ids))))
    for n in rows:
        n.delivered = True
    db.commit()
    return len(rows)


def audit(db: Session, actor_id: str | None, actor_role: str, subject_user_id: str | None, action: str, entity: str, entity_id: str, detail: dict | None = None) -> None:
    db.add(AuditLog(actor_id=actor_id, actor_role=actor_role, subject_user_id=subject_user_id, action=action, entity=entity, entity_id=str(entity_id)[:80], detail=detail or {}))
