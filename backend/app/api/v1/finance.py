"""Ledger, accounts, analytics, budgets, goals and the household view."""

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.dependencies import get_current_user
from app.database.session import get_db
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

router = APIRouter()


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
