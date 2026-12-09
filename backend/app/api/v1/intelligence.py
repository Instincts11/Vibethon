"""Copilot chat, reports, anomaly review, subscriptions and risk scores."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.v1.schemas import AnomalyReviewRequest, ChatRequest, ReportRequest
from app.core.dependencies import get_chat_user, get_current_user
from app.database.session import get_db
from app.models.user import User
from app.services.anomalies import detect_amount_anomalies, list_anomalies, review_anomaly
from app.services.intelligence import chat, generate_report
from app.services.risk import score_transactions
from app.services.subscriptions import subscription_intelligence

router = APIRouter()


@router.post("/intelligence/chat")
def intelligence_chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    # Also accepts the voice agent's chat-only token (see services/voice.py).
    user: User = Depends(get_chat_user),
) -> dict:
    return chat(db, user, payload.question, payload.conversation_id)


@router.get("/intelligence/conversations")
def conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    from sqlalchemy import select

    from app.models.intelligence import Conversation

    items = db.scalars(select(Conversation).where(Conversation.user_id == user.id)).all()
    return {
        "items": [
            {"id": item.id, "title": item.title, "created_at": item.created_at.isoformat()} for item in items
        ]
    }


@router.get("/anomalies")
def anomalies(
    status: str | None = Query(default=None, pattern="^(open|confirmed|dismissed)$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return list_anomalies(db, user, status)


@router.post("/anomalies/detect")
def anomalies_detect(
    method: str = Query(default="ensemble", pattern="^(mad|zscore|isolation_forest|ensemble)$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Scan the user's debits; flags are persisted as open anomalies for review."""
    return detect_amount_anomalies(db, user, method=method, persist=True)


@router.post("/anomalies/{anomaly_id}/review")
def anomalies_review(
    anomaly_id: str,
    payload: AnomalyReviewRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return review_anomaly(db, user, anomaly_id, payload.status)


@router.get("/subscriptions/intelligence")
def subscriptions(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return subscription_intelligence(db, user)


@router.get("/risk/transactions")
def risk_transactions(
    limit: int = Query(default=25, ge=1, le=200),
    min_band: str | None = Query(default=None, pattern="^(low|medium|high)$"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return score_transactions(db, user, limit=limit, min_band=min_band)


@router.post("/reports/generate")
def reports(
    payload: ReportRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return generate_report(db, user, payload.report_type)
