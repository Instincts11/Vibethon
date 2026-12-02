from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.database.session import get_db
from app.models.user import User


def get_current_user(
    db: Session = Depends(get_db),
    x_demo_user: str | None = Header(default=None, alias="X-Demo-User"),
) -> User:
    settings = get_settings()
    if settings.auth_mode != "demo":
        raise HTTPException(status_code=401, detail="Clerk verification is not configured yet.")

    external_id = x_demo_user or settings.demo_user_external_id
    user = (
        db.query(User)
        .options(joinedload(User.preferences))
        .filter(User.external_id == external_id)
        .one_or_none()
    )
    if user is None:
        raise HTTPException(
            status_code=404,
            detail="Demo user is missing. Call POST /api/v1/demo/seed first.",
        )
    return user
