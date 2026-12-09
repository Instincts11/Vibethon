from datetime import date
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, File, Header, HTTPException, Query, Request, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.auth import router as auth_router
from app.core import metrics
from app.core.config import get_settings
from app.core.dependencies import get_chat_user, get_current_user, require_admin
from app.core.rate_limit import limiter
from app.core.resilience import breaker_snapshots
from app.database.session import get_db
from app.ingestion.csv_parser import parse_csv_text
from app.models.user import User
from app.services.anomalies import detect_amount_anomalies, list_anomalies, review_anomaly
from app.services.audit import write_audit
from app.services import feedback as feedback_service
from app.services import voice as voice_service
from app.services.finance import (
    compare_periods,
    compute_overview,
    list_transactions,
    spending_by_category,
    spending_by_merchant,
    workspace_catalog,
)
from app.services.household import household_overview
from app.services.idempotency import complete_idempotent, lookup_or_start
from app.services.intelligence import chat, generate_report
from app.services.risk import score_transactions
from app.services.seed import seed_demo
from app.services import jobs as jobs_service
from app.services.simulations import compare_scenarios, list_scenarios, liquidity_payload, run_scenario
from app.services.subscriptions import subscription_intelligence
from app.services.writes import commit_import

router = APIRouter()
router.include_router(auth_router, prefix="/auth", tags=["auth"])


class ChatRequest(BaseModel):
    question: str = Field(min_length=2)
    conversation_id: str | None = None


class VoiceSessionRequest(BaseModel):
    voice: str | None = Field(default=None, max_length=20)
    conversation_id: str | None = Field(default=None, max_length=64)


class ScenarioRequest(BaseModel):
    scenario_type: str = Field(description="salary_delay | job_loss | emergency_expense | rent_increase | salary_increase | income_reduction | expense_increase | new_emi | major_purchase")
    delay_days: int = Field(default=30, ge=0, le=180)
    expense_amount: str | None = Field(default=None, pattern=r"^\d{1,10}(\.\d{1,2})?$")
    change_pct: float | None = Field(default=None, ge=0, le=100)


class ScenarioCompareRequest(BaseModel):
    scenarios: list[ScenarioRequest] = Field(min_length=1, max_length=4)


class JobRequest(BaseModel):
    job_type: str = Field(description="anomaly_scan | risk_scan | subscription_scan | report")
    params: dict[str, Any] = Field(default_factory=dict)


class ReportRequest(BaseModel):
    report_type: str = "monthly"


class ImportCommitRequest(BaseModel):
    account_id: str | None = None
    records: list[dict[str, Any]] = Field(default_factory=list)
    filename: str | None = None
    kind: str | None = None


class AnomalyReviewRequest(BaseModel):
    status: str = Field(description="confirmed | dismissed | open")


class FeedbackCreateRequest(BaseModel):
    category: str = Field(description="bug | feature | data | account | billing | other")
    subject: str = Field(max_length=300)
    message: str = Field(max_length=8000)
    sentiment: int | None = Field(default=None, ge=1, le=5)
    allow_contact: bool = True
    page_context: str | None = Field(default=None, max_length=400)


class FeedbackReplyRequest(BaseModel):
    message: str = Field(max_length=8000)


class FeedbackRatingRequest(BaseModel):
    rating: int = Field(ge=1, le=5)


class AdminFeedbackReplyRequest(BaseModel):
    message: str = Field(max_length=8000)
    status: str | None = None


class AdminFeedbackUpdateRequest(BaseModel):
    status: str | None = None
    priority: str | None = None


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
            "financial_year_start_month": user.preferences.financial_year_start_month if user.preferences else 4,
        },
    }


@router.get("/financial-data/overview")
def overview(
    period: str = Query(default="auto"),
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if (start is None) != (end is None):
        raise HTTPException(status_code=400, detail="Provide both start and end dates.")
    if start and end and end < start:
        raise HTTPException(status_code=400, detail="End date must be on or after the start date.")
    return compute_overview(db, user, period, start, end)


@router.get("/transactions")
def transactions(
    period: str = Query(default="last_3_months"),
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    q: str | None = Query(default=None, max_length=100, description="Search description or merchant"),
    type: str | None = Query(default=None, pattern="^(debit|credit)$"),
    category: str | None = Query(default=None, max_length=64),
    min_amount: Decimal | None = Query(default=None, ge=0),
    max_amount: Decimal | None = Query(default=None, ge=0),
    sort: str = Query(default="date_desc", pattern="^(date|amount)_(asc|desc)$"),
    page: int | None = Query(default=None, ge=1),
    page_size: int | None = Query(default=None, ge=1, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if (start is None) != (end is None):
        raise HTTPException(status_code=400, detail="Provide both start and end dates.")
    if start and end and end < start:
        raise HTTPException(status_code=400, detail="End date must be on or after the start date.")
    return list_transactions(
        db,
        user,
        period,
        start,
        end,
        q=q,
        txn_type=type,
        category=category,
        min_amount=min_amount,
        max_amount=max_amount,
        sort=sort,
        page=page,
        page_size=page_size,
    )


@router.get("/accounts")
def accounts(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    data = compute_overview(db, user, "auto")
    return {"items": data["accounts"]}


@router.get("/finances/catalog")
def catalog(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return workspace_catalog(db, user)


@router.get("/analytics/spending")
def analytics_spending(
    period: str = Query(default="last_month"),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return spending_by_category(db, user, period)


@router.get("/analytics/merchants")
def analytics_merchants(
    period: str = Query(default="last_month"),
    category: str | None = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return spending_by_merchant(db, user, period, category)


@router.get("/analytics/comparison")
def analytics_comparison(
    left: str = "last_month",
    right: str = "this_month",
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return compare_periods(db, user, left, right)


@router.get("/analytics/cashflow")
def analytics_cashflow(
    period: str = "last_month",
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    overview = compute_overview(db, user, period)
    return {"trend": overview["cashflow_trend"], "kpis": overview["kpis"]}


@router.post("/intelligence/chat")
def intelligence_chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    # Also accepts the voice agent's chat-only token (see services/voice.py).
    user: User = Depends(get_chat_user),
) -> dict:
    return chat(db, user, payload.question, payload.conversation_id)


@router.get("/voice/config")
def voice_config() -> dict:
    """Whether voice chat is available, and the voices the UI may offer."""
    return voice_service.voice_config(get_settings())


@router.post("/voice/session")
def voice_session(
    payload: VoiceSessionRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Mint a LiveKit token for a private room with the FinTwin voice agent dispatched."""
    try:
        session = voice_service.create_voice_session(
            get_settings(), user, voice=payload.voice, conversation_id=payload.conversation_id
        )
    except voice_service.VoiceNotConfigured as exc:
        raise HTTPException(status_code=503, detail={"code": "voice_not_configured", "message": str(exc)}) from exc
    metrics.inc("fintwin_voice_sessions_total", {"voice": session.voice})
    write_audit(
        db,
        action="voice.session_start",
        resource_type="voice_session",
        resource_id=session.room_name,
        user_id=user.id,
        metadata={"voice": session.voice},
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    return session.as_dict()


@router.get("/intelligence/conversations")
def conversations(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    from sqlalchemy import select
    from app.models.intelligence import Conversation

    items = db.scalars(select(Conversation).where(Conversation.user_id == user.id)).all()
    return {"items": [{"id": item.id, "title": item.title, "created_at": item.created_at.isoformat()} for item in items]}


@router.get("/forecasts")
def forecasts(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return liquidity_payload(db, user)


@router.post("/scenarios")
def scenarios(
    payload: ScenarioRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return run_scenario(db, user, payload.scenario_type, payload.delay_days, payload.expense_amount, payload.change_pct)


@router.post("/scenarios/compare")
def scenarios_compare(
    payload: ScenarioCompareRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Run up to four what-ifs against one shared baseline (not persisted)."""
    return compare_scenarios(db, user, [item.model_dump() for item in payload.scenarios])


@router.get("/goals")
def goals(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    data = compute_overview(db, user, "auto")
    return {"items": data["goals"]}


@router.get("/budgets")
def budgets(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    data = compute_overview(db, user, "last_month")
    return {"items": data["budgets"]}


@router.get("/recurring-payments")
def recurring(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    data = compute_overview(db, user, "auto")
    return {"items": data["upcoming_bills"]}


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


# ── Background jobs ────────────────────────────────────────────────────────


@router.post("/jobs", status_code=202)
def jobs_enqueue(
    payload: JobRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Queue a read-only analytics job; poll GET /jobs/{id} for the result."""
    job = jobs_service.enqueue(db, user, payload.job_type, payload.params)
    write_audit(
        db,
        action="job.enqueue",
        resource_type="job",
        resource_id=job["id"],
        user_id=user.id,
        metadata={"job_type": payload.job_type},
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    return job


@router.get("/jobs")
def jobs_list(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return jobs_service.list_jobs(db, user)


@router.get("/jobs/{job_id}")
def jobs_get(job_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return jobs_service.get_job(db, user, job_id)


# ── Operator endpoints (ADMIN_EMAILS only) ─────────────────────────────────


@router.get("/admin/platform/health")
def admin_platform_health(db: Session = Depends(get_db), _: User = Depends(require_admin)) -> dict:
    settings = get_settings()
    return {
        "metrics": metrics.summary(),
        "circuit_breakers": breaker_snapshots(),
        "jobs": jobs_service.admin_overview(db),
        "rate_limit_backend": limiter.backend,
        "ai_provider": settings.ai_provider,
        "environment": settings.app_env,
    }


@router.post("/admin/jobs/{job_id}/requeue")
def admin_job_requeue(job_id: str, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin)) -> dict:
    job = jobs_service.requeue(db, job_id)
    write_audit(
        db,
        action="job.requeue",
        resource_type="job",
        resource_id=job_id,
        user_id=admin.id,
        actor="admin",
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    return job


@router.get("/scenarios/history")
def scenarios_history(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return list_scenarios(db, user, page=page, page_size=page_size)


@router.get("/household")
def household(
    start: date | None = Query(default=None),
    end: date | None = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if (start is None) != (end is None):
        raise HTTPException(status_code=400, detail="Provide both start and end dates.")
    if start and end and end < start:
        raise HTTPException(status_code=400, detail="End date must be on or after the start date.")
    return household_overview(db, user, start, end)


@router.post("/reports/generate")
def reports(
    payload: ReportRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return generate_report(db, user, payload.report_type)


@router.post("/imports")
async def imports(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if not file.filename:
        raise HTTPException(status_code=400, detail="A file is required.")
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV import is enabled in this stage. PDF lands next.")
    limit = get_settings().max_request_bytes
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail="File is too large.")
    raw = data.decode("utf-8", errors="replace")
    try:
        parsed = parse_csv_text(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    parsed["filename"] = file.filename
    parsed["user_id"] = user.id
    parsed["status"] = "preview"
    kind = parsed.get("kind") or "statement"
    parsed["notes"] = (
        "Twin pack preview (goals/assets/liabilities/budgets). Commit to fill those Finances cards."
        if kind == "twin_pack"
        else "Statement preview ready. Commit to save ledger rows into the twin."
    )
    return parsed


@router.post("/imports/commit")
def imports_commit(
    payload: ImportCommitRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> dict:
    if not payload.records:
        raise HTTPException(status_code=400, detail="No records to commit.")
    started = lookup_or_start(
        db,
        user,
        key=idempotency_key,
        method="POST",
        path=str(request.url.path),
    )
    if started and started[0] == "replay":
        return started[1]  # type: ignore[return-value]
    record = started[1] if started else None  # type: ignore[index]
    result = commit_import(
        db,
        user,
        account_id=payload.account_id,
        records=payload.records,
        filename=payload.filename,
        kind=payload.kind,
    )
    write_audit(
        db,
        action="import.commit",
        resource_type="import_batch",
        resource_id=str(result.get("batch_id")),
        user_id=user.id,
        metadata={"inserted": result.get("inserted"), "kind": payload.kind or result.get("kind")},
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    if record is not None and not isinstance(record, dict):
        complete_idempotent(db, record, 200, result)
        db.commit()
    return result


# ── Feedback & support ─────────────────────────────────────────────────────


def _audit_feedback(db: Session, request: Request, user: User, action: str, thread_id: str, **metadata: Any) -> None:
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
def feedback_detail(thread_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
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
def admin_feedback_detail(thread_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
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
    _audit_feedback(db, request, user, "feedback.admin_update", thread_id, status=payload.status, priority=payload.priority)
    db.commit()
    return result
