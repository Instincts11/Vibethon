"""Feedback threads for users and the admin support desk."""

from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.orm import Session

from app.api.v1.schemas import (
    AdminFeedbackReplyRequest,
    AdminFeedbackUpdateRequest,
    FeedbackCreateRequest,
    FeedbackRatingRequest,
    FeedbackReplyRequest,
)
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.user import User
from app.services import feedback as feedback_service
from app.services.audit import write_audit

router = APIRouter()


def _audit_feedback(
    db: Session, request: Request, user: User, action: str, thread_id: str, **metadata: Any
) -> None:
    write_audit(
        db,
        action=action,
        resource_type="feedback_thread",
        resource_id=thread_id,
        user_id=user.id,
        actor="admin" if action.startswith("feedback.admin") else "user",
        metadata=metadata or None,
        request_id=getattr(request.state, "request_id", None),
        ip_address=request.client.host if request.client else None,
    )


@router.post("/feedback", status_code=201)
def feedback_create(
    payload: FeedbackCreateRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    result = feedback_service.create_thread(
        db,
        user,
        category=payload.category,
        subject=payload.subject,
        body=payload.message,
        sentiment=payload.sentiment,
        allow_contact=payload.allow_contact,
        page_context=payload.page_context,
        client_info=request.headers.get("user-agent"),
    )
    _audit_feedback(db, request, user, "feedback.create", result["id"], category=payload.category)
    db.commit()
    return result


@router.get("/feedback")
def feedback_list(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return feedback_service.list_threads(db, user)


@router.get("/feedback/{thread_id}")
def feedback_detail(
    thread_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> dict:
    result = feedback_service.get_thread(db, user, thread_id)
    db.commit()
    return result


@router.post("/feedback/{thread_id}/messages")
def feedback_reply(
    thread_id: str,
    payload: FeedbackReplyRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    result = feedback_service.user_reply(db, user, thread_id, payload.message)
    _audit_feedback(db, request, user, "feedback.reply", thread_id)
    db.commit()
    return result


@router.post("/feedback/{thread_id}/rating")
def feedback_rate(
    thread_id: str,
    payload: FeedbackRatingRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    result = feedback_service.rate_resolution(db, user, thread_id, payload.rating)
    _audit_feedback(db, request, user, "feedback.rate", thread_id, rating=payload.rating)
    db.commit()
    return result


@router.post("/feedback/{thread_id}/resolve")
def feedback_resolve(
    thread_id: str,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    result = feedback_service.user_close(db, user, thread_id)
    _audit_feedback(db, request, user, "feedback.resolve", thread_id)
    db.commit()
    return result


@router.get("/admin/feedback")
def admin_feedback_list(
    status: str | None = Query(default="active"),
    category: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    feedback_service.require_admin(user)
    return feedback_service.admin_list(db, status=status, category=category, query=q)


@router.get("/admin/feedback/{thread_id}")
def admin_feedback_detail(
    thread_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)
) -> dict:
    feedback_service.require_admin(user)
    result = feedback_service.admin_get(db, thread_id)
    db.commit()
    return result


@router.post("/admin/feedback/{thread_id}/messages")
def admin_feedback_reply(
    thread_id: str,
    payload: AdminFeedbackReplyRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    feedback_service.require_admin(user)
    result = feedback_service.admin_reply(db, user, thread_id, payload.message, payload.status)
    _audit_feedback(db, request, user, "feedback.admin_reply", thread_id, status=result["status"])
    db.commit()
    return result


@router.patch("/admin/feedback/{thread_id}")
def admin_feedback_update(
    thread_id: str,
    payload: AdminFeedbackUpdateRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    feedback_service.require_admin(user)
    result = feedback_service.admin_update(db, thread_id, status=payload.status, priority=payload.priority)
    _audit_feedback(
        db,
        request,
        user,
        "feedback.admin_update",
        thread_id,
        status=payload.status,
        priority=payload.priority,
    )
    db.commit()
    return result
