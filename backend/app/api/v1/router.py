from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.v1.auth import router as auth_router
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.ingestion.csv_parser import parse_csv_text
from app.models.user import User
from app.services.finance import (
    compare_periods,
    compute_overview,
    list_transactions,
    spending_by_category,
    spending_by_merchant,
    workspace_catalog,
)
from app.services.household import household_overview
from app.services.intelligence import chat, generate_report
from app.services.seed import seed_demo
from app.services.simulations import liquidity_payload, run_scenario
from app.services.writes import commit_import

router = APIRouter()
router.include_router(auth_router, prefix="/auth", tags=["auth"])


class ChatRequest(BaseModel):
    question: str = Field(min_length=2)
    conversation_id: str | None = None


class ScenarioRequest(BaseModel):
    scenario_type: str
    delay_days: int = 30
    expense_amount: str | None = None


class ReportRequest(BaseModel):
    report_type: str = "monthly"


class ImportCommitRequest(BaseModel):
    account_id: str | None = None
    records: list[dict[str, Any]] = Field(default_factory=list)
    filename: str | None = None
    kind: str | None = None


@router.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "fintwin-api"}


@router.post("/demo/seed")
def seed(force: bool = False, db: Session = Depends(get_db)) -> dict:
    user = seed_demo(db, force=force)
    return {"user_id": user.id, "email": user.email, "name": user.full_name, "is_demo": user.is_demo}


@router.get("/users/me")
def me(user: User = Depends(get_current_user)) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_demo": user.is_demo,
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
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if (start is None) != (end is None):
        raise HTTPException(status_code=400, detail="Provide both start and end dates.")
    if start and end and end < start:
        raise HTTPException(status_code=400, detail="End date must be on or after the start date.")
    return list_transactions(db, user, period, start, end)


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
    user: User = Depends(get_current_user),
) -> dict:
    return chat(db, user, payload.question, payload.conversation_id)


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
    return run_scenario(db, user, payload.scenario_type, payload.delay_days, payload.expense_amount)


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
def anomalies(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    data = compute_overview(db, user, "auto")
    return {"items": data["anomalies"]}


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
    raw = (await file.read()).decode("utf-8", errors="replace")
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
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if not payload.records:
        raise HTTPException(status_code=400, detail="No records to commit.")
    return commit_import(
        db,
        user,
        account_id=payload.account_id,
        records=payload.records,
        filename=payload.filename,
        kind=payload.kind,
    )
