from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.security import VOICE_SCOPE, TokenError, decode_access_claims
from app.database.session import get_db
from app.models.user import User


def _resolve_user(
    db: Session,
    authorization: str | None,
    x_demo_user: str | None,
    allowed_scopes: frozenset[str],
) -> User:
    settings = get_settings()
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization.split(" ", 1)[1].strip()
        try:
            claims = decode_access_claims(token)
        except TokenError as exc:
            raise HTTPException(status_code=401, detail=exc.message) from exc
        scope = claims.get("scp")
        # Scoped tokens (e.g. the voice agent's) are least-privilege: only the
        # routes that opt in accept them; a full session token has no scope.
        if scope and scope not in allowed_scopes:
            raise HTTPException(status_code=403, detail="This token is not allowed to use this endpoint.")
        user = (
            db.query(User)
            .options(joinedload(User.preferences))
            .filter(User.id == claims["sub"])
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
    external_id = (
        settings.demo_user_external_id
        if settings.is_production
        else (x_demo_user or settings.demo_user_external_id)
    )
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


def get_current_user(
    db: Session = Depends(get_db),
    authorization: str | None = Header(default=None),
    x_demo_user: str | None = Header(default=None, alias="X-Demo-User"),
) -> User:
    return _resolve_user(db, authorization, x_demo_user, frozenset())


def get_chat_user(
    db: Session = Depends(get_db),
    authorization: str | None = Header(default=None),
    x_demo_user: str | None = Header(default=None, alias="X-Demo-User"),
) -> User:
    """Like ``get_current_user`` but also accepts the voice agent's scoped token."""
    return _resolve_user(db, authorization, x_demo_user, frozenset({VOICE_SCOPE}))


def require_admin(user: User = Depends(get_current_user)) -> User:
    """Role check for operator endpoints. Admins are listed in ADMIN_EMAILS."""
    from app.services.feedback import is_admin

    if not is_admin(user):
        # 404 rather than 403 so the endpoint's existence isn't advertised.
        raise HTTPException(status_code=404, detail="Not found.")
    return user
