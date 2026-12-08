from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.security import TokenError, decode_access_token
from app.database.session import get_db
from app.models.user import User


def get_current_user(
    db: Session = Depends(get_db),
    authorization: str | None = Header(default=None),
    x_demo_user: str | None = Header(default=None, alias="X-Demo-User"),
) -> User:
    settings = get_settings()
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        try:
            user_id = decode_access_token(token)
        except TokenError as exc:
            raise HTTPException(status_code=401, detail=exc.message) from exc
        user = (
            db.query(User)
            .options(joinedload(User.preferences))
            .filter(User.id == user_id)
            .one_or_none()
        )
        if user is None:
            raise HTTPException(status_code=401, detail="Sign in required.")
        return user

    if settings.auth_mode != "demo":
        raise HTTPException(status_code=401, detail="Sign in required.")

    # Production demo mode exposes exactly one shared showcase account: the
    # X-Demo-User override (handy for local multi-user testing) would let any
    # caller act as any demo user, so it is ignored there.
    external_id = settings.demo_user_external_id if settings.is_production else (x_demo_user or settings.demo_user_external_id)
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


def require_admin(user: User = Depends(get_current_user)) -> User:
    """Role check for operator endpoints. Admins are listed in ADMIN_EMAILS."""
    from app.services.feedback import is_admin

    if not is_admin(user):
        # 404 rather than 403 so the endpoint's existence isn't advertised.
        raise HTTPException(status_code=404, detail="Not found.")
    return user
