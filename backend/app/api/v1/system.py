"""Service health, demo seeding and the signed-in user."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.services import feedback as feedback_service
from app.services.seed import seed_demo

router = APIRouter()


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "fintwin-api", "version": "0.2.0"}


@router.post("/demo/seed")
def seed(force: bool = False, db: Session = Depends(get_db)) -> dict:
    """Idempotently create the demo twin. ``force`` (wipe and rebuild) is dev-only."""
    if force and get_settings().is_production:
        raise HTTPException(status_code=403, detail="Resetting demo data is disabled in production.")
    user = seed_demo(db, force=force)
    return {"user_id": user.id, "email": user.email, "name": user.full_name, "is_demo": user.is_demo}


@router.get("/users/me")
def me(user: User = Depends(get_current_user)) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_demo": user.is_demo,
        "is_admin": feedback_service.is_admin(user),
        "preferences": {
            "currency": user.preferences.currency if user.preferences else "INR",
            "timezone": user.preferences.timezone if user.preferences else "Asia/Kolkata",
            "financial_year_start_month": user.preferences.financial_year_start_month
            if user.preferences
            else 4,
        },
    }
