from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.core import login_guard
from app.core.security import create_access_token
from app.database.session import get_db
from app.models.user import User
from app.services.accounts import authenticate, register_account, start_demo_session
from app.services.audit import write_audit

router = APIRouter()


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


def session_payload(user: User) -> dict:
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "is_demo": user.is_demo,
        },
    }


@router.post("/register", status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> dict:
    user = register_account(db, payload.full_name, payload.email, payload.password)
    return session_payload(user)


@router.post("/demo", status_code=201)
def demo(request: Request, db: Session = Depends(get_db)) -> dict:
    """One-click demo: a fresh, pre-filled twin private to this visitor."""
    user = start_demo_session(db)
    write_audit(
        db,
        action="auth.demo_session",
        resource_type="session",
        resource_id=user.id,
        user_id=user.id,
        actor="user",
        request_id=getattr(request.state, "request_id", None),
        ip_address=request.client.host if request.client else None,
        commit=True,
    )
    return session_payload(user)


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)) -> dict:
    ip = request.client.host if request.client else None
    request_id = getattr(request.state, "request_id", None)
    login_guard.check_allowed(payload.email, ip)
    try:
        user = authenticate(db, payload.email, payload.password)
    except HTTPException as exc:
        if exc.status_code == 401:
            login_guard.record_failure(payload.email, ip)
            # Never log the password or the raw email; a hash-free domain is enough to triage.
            write_audit(
                db,
                action="auth.login_failed",
                resource_type="session",
                actor="anonymous",
                metadata={"email_domain": payload.email.split("@")[-1].lower()},
                request_id=request_id,
                ip_address=ip,
                commit=True,
            )
        raise
    login_guard.record_success(payload.email, ip)
    write_audit(
        db,
        action="auth.login",
        resource_type="session",
        resource_id=user.id,
        user_id=user.id,
        actor="user",
        request_id=request_id,
        ip_address=ip,
        commit=True,
    )
    return session_payload(user)
