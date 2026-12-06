from uuid import uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.user import User, UserFinancialPreference
from app.services.seed import DEMO_EMAIL, DEMO_FULL_NAME, ensure_static_twin


def register_account(db: Session, full_name: str, email: str, password: str) -> User:
    normalized = email.strip().lower()
    existing = db.scalar(select(User).where(User.email == normalized))
    if existing:
        raise HTTPException(status_code=409, detail="An account with this email already exists. Sign in instead.")

    resolved_name = DEMO_FULL_NAME if normalized == DEMO_EMAIL else full_name.strip()
    user = User(
        external_id=f"local:{uuid4()}",
        email=normalized,
        full_name=resolved_name,
        password_hash=hash_password(password),
        is_demo=False,
    )
    db.add(user)
    db.flush()
    db.add(
        UserFinancialPreference(
            user_id=user.id,
            currency="INR",
            timezone="Asia/Kolkata",
            financial_year_start_month=4,
        )
    )
    db.commit()
    db.refresh(user)
    return ensure_static_twin(db, user)


def authenticate(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.strip().lower()))
    if user and user.is_demo and not user.password_hash:
        raise HTTPException(
            status_code=401,
            detail="The demo twin has no password. Create your own account to sign in.",
        )
    if user is None or not verify_password(password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    return ensure_static_twin(db, user)
