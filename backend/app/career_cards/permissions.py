"""Role checks for Career Cards. Roles live on the user row and are only changed by admins.

- learner  (default): own cards and applications only.
- employer: members of an employer profile see consented applicants for that employer only.
- admin:    manages cards, opportunities, employers and roles. Bootstrapped from ADMIN_EMAILS.
"""

from __future__ import annotations

from fastapi import Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import User
from ..models_career import EmployerMember
from ..security import get_current_user


def role_of(db: Session, user: User) -> str:
    if user.email.lower() in settings.admin_emails and user.role != "admin":
        user.role = "admin"
        db.commit()
    return user.role or "learner"


def require_admin(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
    if role_of(db, user) != "admin":
        raise HTTPException(403, "Admins only.")
    return user


def employer_ids(db: Session, user: User) -> list[str]:
    return list(db.scalars(select(EmployerMember.employer_id).where(EmployerMember.user_id == user.id)))


def require_employer(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
    if role_of(db, user) not in ("employer", "admin") or (role_of(db, user) == "employer" and not employer_ids(db, user)):
        raise HTTPException(403, "Employer accounts only.")
    return user
