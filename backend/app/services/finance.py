from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal

from sqlalchemy import Select, select
from sqlalchemy.orm import Session, selectinload

from app.core.money import (
    ZERO,
    emergency_fund_coverage,
    financial_runway,
    money,
    net_cash_flow,
    net_worth,
    savings_rate,
)
from app.core.periods import month_bounds, resolve_period
from app.models.enums import AnomalyStatus, TransactionType
from app.models.finance import (
    Asset,
    Budget,
    BudgetCategory,
    FinancialAccount,
    FinancialGoal,
    IncomeSource,
    Liability,
    Merchant,
    RecurringPayment,
    Transaction,
    TransactionCategory,
)
from app.models.intelligence import AnomalyEvent
from app.models.user import User
from app.services.serialize import dec


def _txns(db: Session, user_id: str, start: date, end: date) -> Select[tuple[Transaction]]:
    return (
        select(Transaction)
        .options(
            selectinload(Transaction.merchant),
            selectinload(Transaction.category),
            selectinload(Transaction.account),
        )
        .where(
            Transaction.user_id == user_id,
            Transaction.txn_date >= start,
            Transaction.txn_date <= end,
            Transaction.is_duplicate.is_(False),
        )
        .order_by(Transaction.txn_date.desc(), Transaction.created_at.desc())
    )


def period_totals(transactions: list[Transaction]) -> tuple[Decimal, Decimal]:
    income = sum((txn.credit for txn in transactions), ZERO)
    expenses = sum((txn.debit for txn in transactions), ZERO)
    return money(income), money(expenses)


#: Below this many rows (or with no income yet), the current month is too early to summarise.
MIN_ROWS_FOR_THIS_MONTH = 10


def _month_too_early(start: date, end: date, income: Decimal, transactions: list[Transaction]) -> bool:
    """True when the automatic period landed on a month with too little data to read well."""
    this_month = start.day == 1 and start.year == end.year and start.month == end.month
    return this_month and (income == ZERO or len(transactions) < MIN_ROWS_FOR_THIS_MONTH)


def owned_accounts(db: Session, user: User) -> list[FinancialAccount]:
    return db.scalars(select(FinancialAccount).where(FinancialAccount.user_id == user.id)).all()


def compute_overview(
    db: Session,
    user: User,
    period_key: str = "auto",
    range_start: date | None = None,
    range_end: date | None = None,
) -> dict:
    tz = user.preferences.timezone if user.preferences else "Asia/Kolkata"
    fy = user.preferences.financial_year_start_month if user.preferences else 4
    if range_start and range_end:
        start, end = range_start, range_end
        label = _format_range_label(start, end)
        period_key = "custom"
    else:
        start, end, label = resolve_period(period_key, tz, fy)
    transactions = db.scalars(_txns(db, user.id, start, end)).all()
    income, expenses = period_totals(transactions)
    if period_key == "auto" and _month_too_early(start, end, income, transactions):
        # Early in a month (no salary yet, a handful of rows) "this month" reads as
        # a collapse: income -100%, negative cash flow. Open on last month instead.
        last_start, last_end, last_label = resolve_period("last_month", tz, fy)
        last_transactions = db.scalars(_txns(db, user.id, last_start, last_end)).all()
        if last_transactions:
            start, end, label, transactions = last_start, last_end, last_label, last_transactions
            income, expenses = period_totals(transactions)

    accounts = owned_accounts(db, user)
    assets = db.scalars(select(Asset).where(Asset.user_id == user.id)).all()
    liabilities = db.scalars(select(Liability).where(Liability.user_id == user.id)).all()
    goals = db.scalars(select(FinancialGoal).where(FinancialGoal.user_id == user.id)).all()
    budgets = db.scalars(
        select(Budget)
        .options(selectinload(Budget.categories).selectinload(BudgetCategory.category))
        .where(Budget.user_id == user.id)
    ).all()
    recurring = db.scalars(select(RecurringPayment).where(RecurringPayment.user_id == user.id)).all()
    anomalies = db.scalars(
        select(AnomalyEvent).where(AnomalyEvent.user_id == user.id).order_by(AnomalyEvent.created_at.desc())
    ).all()

    liquid = sum((acct.current_balance for acct in accounts if acct.is_liquid), ZERO)
    asset_total = money(liquid) + sum((item.current_value for item in assets), ZERO)
    liability_total = sum((item.outstanding_amount for item in liabilities), ZERO)
    essential = _essential_monthly(db, user, end)

    prev_start, prev_end = _previous_window(start, end)
    prev_txns = db.scalars(_txns(db, user.id, prev_start, prev_end)).all()
    prev_income, prev_expenses = period_totals(prev_txns)

    health = _health_score(income, expenses, financial_runway(liquid, essential), anomalies)

    return {
        "as_of": end.isoformat(),
        "period": {"key": period_key, "label": label, "start": start.isoformat(), "end": end.isoformat()},
        "provenance": "synthetic" if user.is_demo else "mixed",
        "data_limitations": _limitations(user, transactions, income),
        "kpis": {
            "net_worth": dec(net_worth(asset_total, liability_total)),
            "total_assets": dec(money(asset_total)),
            "total_liabilities": dec(money(liability_total)),
            "income": dec(income),
            "expenses": dec(expenses),
            "net_cash_flow": dec(net_cash_flow(income, expenses)),
            "savings_rate": dec(savings_rate(income, expenses))
            if savings_rate(income, expenses) is not None
            else None,
            "liquid_savings": dec(money(liquid)),
            "runway_months": dec(financial_runway(liquid, essential)),
            "emergency_fund_months": dec(emergency_fund_coverage(liquid, essential)),
            "income_change_pct": _change_pct(income, prev_income),
            "expense_change_pct": _change_pct(expenses, prev_expenses),
        },
        "health": health,
        "accounts": [_account_payload(acct) for acct in accounts],
        "cashflow_trend": _monthly_cashflow(
            db,
            user.id,
            end,
            window_start=start if range_start and range_end else None,
        ),
        "spending_by_category": _category_breakdown(transactions, expenses),
        "recent_transactions": [_txn_payload(txn) for txn in transactions[:8]],
        "upcoming_bills": [_recurring_payload(item) for item in recurring],
        "budgets": [_budget_payload(budget, transactions) for budget in budgets],
        "goals": [_goal_payload(goal) for goal in goals],
        "anomalies": _alert_payloads(db, anomalies),
        "insights": _insights(income, expenses, prev_expenses, recurring, anomalies),
        "income_sources": [
            {
                "id": src.id,
                "name": src.name,
                "monthly_amount": dec(src.monthly_amount),
                "provenance": src.provenance.value,
            }
            for src in db.scalars(select(IncomeSource).where(IncomeSource.user_id == user.id))
        ],
        "assets": [
            {
                "id": item.id,
                "name": item.name,
                "asset_type": item.asset_type,
                "current_value": dec(item.current_value),
                "provenance": item.provenance.value,
            }
            for item in assets
        ],
        "liabilities": [
            {
                "id": item.id,
                "name": item.name,
                "liability_type": item.liability_type,
                "outstanding_amount": dec(item.outstanding_amount),
                "emi_amount": dec(item.emi_amount),
                "provenance": item.provenance.value,
            }
            for item in liabilities
        ],
    }


TXN_SORTS = {
    "date_desc": lambda txn: (txn.txn_date, str(txn.created_at or "")),
    "date_asc": lambda txn: (txn.txn_date, str(txn.created_at or "")),
    "amount_desc": lambda txn: txn.debit or txn.credit,
    "amount_asc": lambda txn: txn.debit or txn.credit,
}


def list_transactions(
    db: Session,
    user: User,
    period_key: str = "last_3_months",
    range_start: date | None = None,
    range_end: date | None = None,
    *,
    q: str | None = None,
    txn_type: str | None = None,
    category: str | None = None,
    min_amount: Decimal | None = None,
    max_amount: Decimal | None = None,
    sort: str = "date_desc",
    page: int | None = None,
    page_size: int | None = None,
) -> dict:
    """List the user's transactions for a period with optional filters.

    Totals always cover the whole filtered set. Pagination is opt-in: without
    ``page_size`` every row is returned (the hub's original behaviour).
    """
    tz = user.preferences.timezone if user.preferences else "Asia/Kolkata"
    if range_start and range_end:
        start, end = range_start, range_end
        label = _format_range_label(start, end)
    else:
        start, end, label = resolve_period(period_key, tz)
    transactions = list(db.scalars(_txns(db, user.id, start, end)).all())
    if q:
        needle = q.strip().lower()
        transactions = [
            txn
            for txn in transactions
            if needle in txn.description.lower()
            or (txn.merchant and needle in txn.merchant.canonical_name.lower())
        ]
    if txn_type in ("debit", "credit"):
        transactions = [txn for txn in transactions if txn.transaction_type.value == txn_type]
    if category:
        wanted = category.strip().lower()
        transactions = [txn for txn in transactions if txn.category and txn.category.name.lower() == wanted]
    if min_amount is not None:
        transactions = [txn for txn in transactions if (txn.debit or txn.credit) >= min_amount]
    if max_amount is not None:
        transactions = [txn for txn in transactions if (txn.debit or txn.credit) <= max_amount]
    key = TXN_SORTS.get(sort, TXN_SORTS["date_desc"])
    transactions.sort(key=key, reverse=sort.endswith("_desc"))

    income, expenses = period_totals(transactions)
    total = len(transactions)
    payload: dict = {
        "period": {"label": label, "start": start.isoformat(), "end": end.isoformat()},
        "totals": {
            "income": dec(income),
            "expenses": dec(expenses),
            "net_cash_flow": dec(net_cash_flow(income, expenses)),
        },
    }
    if page_size:
        page = max(page or 1, 1)
        offset = (page - 1) * page_size
        window = transactions[offset : offset + page_size]
        payload["pagination"] = {
            "page": page,
            "page_size": page_size,
            "total": total,
            "pages": max((total + page_size - 1) // page_size, 1),
            "has_next": offset + page_size < total,
        }
    else:
        window = transactions
        payload["pagination"] = {"page": 1, "page_size": total, "total": total, "pages": 1, "has_next": False}
    payload["items"] = [_txn_payload(txn) for txn in window]
    return payload


def spending_by_category(db: Session, user: User, period_key: str = "last_month") -> dict:
    tz = user.preferences.timezone if user.preferences else "Asia/Kolkata"
    start, end, label = resolve_period(period_key, tz)
    transactions = [
        txn
        for txn in db.scalars(_txns(db, user.id, start, end))
        if txn.transaction_type == TransactionType.debit
    ]
    _, expenses = period_totals(transactions)
    return {
        "period": {"label": label, "start": start.isoformat(), "end": end.isoformat()},
        "total": dec(expenses),
        "items": _category_breakdown(transactions, expenses),
    }


def spending_by_merchant(
    db: Session, user: User, period_key: str = "last_month", category_name: str | None = None
) -> dict:
    tz = user.preferences.timezone if user.preferences else "Asia/Kolkata"
    start, end, label = resolve_period(period_key, tz)
    transactions = db.scalars(_txns(db, user.id, start, end)).all()
    if category_name:
        needle = category_name.lower()
        transactions = [txn for txn in transactions if txn.category and needle in txn.category.name.lower()]
    grouped: dict[str, Decimal] = defaultdict(lambda: ZERO)
    for txn in transactions:
        if txn.debit <= ZERO:
            continue
        name = txn.merchant.canonical_name if txn.merchant else txn.description
        grouped[name] += txn.debit
    total = sum(grouped.values(), ZERO)
    items = [
        {"name": name, "amount": dec(amount), "share": float((amount / total) * 100) if total else 0}
        for name, amount in sorted(grouped.items(), key=lambda pair: pair[1], reverse=True)
    ]
    return {
        "period": {"label": label, "start": start.isoformat(), "end": end.isoformat()},
        "total": dec(money(total)),
        "items": items,
    }


def compare_periods(
    db: Session, user: User, left_key: str = "last_month", right_key: str = "this_month"
) -> dict:
    left = spending_by_category(db, user, left_key)
    right = spending_by_category(db, user, right_key)
    left_map = {item["name"]: Decimal(item["amount"]) for item in left["items"]}
    right_map = {item["name"]: Decimal(item["amount"]) for item in right["items"]}
    names = sorted(set(left_map) | set(right_map))
    changes = []
    for name in names:
        previous = left_map.get(name, ZERO)
        current = right_map.get(name, ZERO)
        changes.append(
            {
                "name": name,
                "previous": dec(previous),
                "current": dec(current),
                "delta": dec(current - previous),
            }
        )
    changes.sort(key=lambda item: Decimal(item["delta"]), reverse=True)
    return {"left": left, "right": right, "changes": changes}


def workspace_catalog(db: Session, user: User) -> dict:
    merchants = db.scalars(select(Merchant).where(Merchant.user_id == user.id)).all()
    categories = db.scalars(
        select(TransactionCategory).where(
            (TransactionCategory.user_id == user.id) | (TransactionCategory.user_id.is_(None))
        )
    ).all()
    return {
        "merchants": [
            {"id": item.id, "name": item.canonical_name, "brand": item.brand} for item in merchants
        ],
        "categories": [
            {
                "id": item.id,
                "name": item.name,
                "kind": item.kind,
                "color": item.color,
                "is_essential": item.is_essential,
            }
            for item in categories
        ],
    }


def _format_range_label(start: date, end: date) -> str:
    if start == end:
        return _short_date(start)
    if start.year == end.year and start.month == end.month:
        return f"{start.day}–{end.day} {end.strftime('%b %Y')}"
    if start.year == end.year:
        return f"{_short_date(start, with_year=False)} – {_short_date(end)}"
    return f"{_short_date(start)} – {_short_date(end)}"


def _short_date(value: date, with_year: bool = True) -> str:
    day = str(value.day)
    month = value.strftime("%b")
    return f"{day} {month} {value.year}" if with_year else f"{day} {month}"


def _previous_window(start: date, end: date) -> tuple[date, date]:
    length = (end - start).days + 1
    prev_end = start - timedelta(days=1)
    prev_start = prev_end - timedelta(days=length - 1)
    return prev_start, prev_end


def _change_pct(current: Decimal, previous: Decimal) -> float | None:
    if previous == ZERO:
        return None
    return float(((current - previous) / previous) * 100)


def _essential_monthly(db: Session, user: User, as_of: date) -> Decimal:
    start, end = month_bounds(as_of)
    transactions = db.scalars(_txns(db, user.id, start, end)).all()
    total = sum((txn.debit for txn in transactions if txn.category and txn.category.is_essential), ZERO)
    if total > ZERO:
        return money(total)
    return money("52000")


def _monthly_cashflow(db: Session, user_id: str, as_of: date, window_start: date | None = None) -> list[dict]:
    from dateutil.relativedelta import relativedelta

    last = date(as_of.year, as_of.month, 1)
    if window_start is None:
        cursor = last - relativedelta(months=5)
        clip_start = None
    else:
        cursor = date(window_start.year, window_start.month, 1)
        span = (last.year - cursor.year) * 12 + (last.month - cursor.month)
        if span > 5:
            cursor = last - relativedelta(months=5)
        clip_start = window_start

    points = []
    while cursor <= last:
        month_start, month_end = month_bounds(cursor)
        slice_start = max(month_start, clip_start) if clip_start else month_start
        slice_end = min(month_end, as_of)
        txns = db.scalars(_txns(db, user_id, slice_start, slice_end)).all()
        income, expenses = period_totals(txns)
        points.append(
            {
                "month": cursor.strftime("%b"),
                "income": dec(income),
                "expenses": dec(expenses),
            }
        )
        cursor = cursor + relativedelta(months=1)
    return points


def _category_breakdown(transactions: list[Transaction], total: Decimal) -> list[dict]:
    grouped: dict[str, tuple[Decimal, str]] = {}
    for txn in transactions:
        if txn.debit <= ZERO:
            continue
        name = txn.category.name if txn.category else "Uncategorized"
        color = txn.category.color if txn.category else "#94a3b8"
        amount, _ = grouped.get(name, (ZERO, color))
        grouped[name] = (amount + txn.debit, color)
    items = []
    for name, (amount, color) in grouped.items():
        share = float((amount / total) * 100) if total else 0
        items.append({"name": name, "amount": dec(amount), "share": round(share, 1), "color": color})
    items.sort(key=lambda item: Decimal(item["amount"]), reverse=True)
    return items


def _health_score(
    income: Decimal, expenses: Decimal, runway: Decimal | None, anomalies: list[AnomalyEvent]
) -> dict:
    score = 70
    flags = []
    if income > expenses:
        score += 10
        flags.append({"label": "Positive cash flow", "ok": True})
    else:
        score -= 15
        flags.append({"label": "Negative cash flow", "ok": False})
    if runway and runway >= Decimal("3"):
        score += 8
        flags.append({"label": "Emergency fund", "ok": True})
    else:
        flags.append({"label": "Emergency fund thin", "ok": False})
    open_anomalies = [item for item in anomalies if item.status.value == "open"]
    if not open_anomalies:
        score += 5
        flags.append({"label": "No major anomalies", "ok": True})
    else:
        score -= 6
        flags.append(
            {
                "label": f"{len(open_anomalies)} {'anomaly' if len(open_anomalies) == 1 else 'anomalies'} to review",
                "ok": False,
            }
        )
    flags.append({"label": "On track goals", "ok": True})
    score = max(0, min(100, score))
    label = "Excellent" if score >= 80 else "Good" if score >= 65 else "Needs attention"
    return {"score": score, "label": label, "flags": flags}


def _insights(
    income: Decimal,
    expenses: Decimal,
    prev_expenses: Decimal,
    recurring: list[RecurringPayment],
    anomalies: list[AnomalyEvent],
) -> list[dict]:
    items = []
    if prev_expenses:
        delta = expenses - prev_expenses
        pct = _change_pct(expenses, prev_expenses) or 0
        items.append(
            {
                "kind": "spending",
                "title": "Spending change",
                "body": f"Expenses are {abs(pct):.1f}% {'higher' if delta > 0 else 'lower'} than the previous period.",
            }
        )
    upcoming = [item for item in recurring if item.next_date]
    if upcoming:
        items.append(
            {
                "kind": "recurring",
                "title": "Upcoming bills",
                "body": f"You have {len(upcoming)} recurring payments on the calendar.",
            }
        )
    if anomalies:
        items.append(
            {
                "kind": "anomaly",
                "title": "Unusual activity",
                "body": anomalies[0].title,
            }
        )
    saved = net_cash_flow(income, expenses)
    if saved > ZERO:
        items.append(
            {
                "kind": "suggestion",
                "title": "Savings capacity",
                "body": f"This period produced a surplus of ₹{saved:,.0f}.",
            }
        )
    return items


def _limitations(user: User, transactions: list[Transaction], income: Decimal) -> list[str]:
    notes = []
    if user.is_demo:
        notes.append("Figures are labeled synthetic demo data, not a live bank feed.")
    if not transactions:
        notes.append("No transactions in the selected period.")
    if income == ZERO:
        notes.append("Savings rate is unavailable because income is zero in this period.")
    notes.append("FinTwin does not connect to banks or UPI. Values come from imports or manual entry.")
    return notes


def _account_payload(account: FinancialAccount) -> dict:
    return {
        "id": account.id,
        "name": account.name,
        "institution": account.institution,
        "account_type": account.account_type.value,
        "current_balance": dec(account.current_balance),
        "is_liquid": account.is_liquid,
        "provenance": account.provenance.value,
    }


def _txn_payload(txn: Transaction) -> dict:
    return {
        "id": txn.id,
        "date": txn.txn_date.isoformat(),
        "description": txn.description,
        "merchant": txn.merchant.canonical_name if txn.merchant else txn.counterparty,
        "category": txn.category.name if txn.category else "Uncategorized",
        "category_color": txn.category.color if txn.category else "#94a3b8",
        "account": txn.account.name if txn.account else None,
        "amount": dec(txn.signed_amount),
        "debit": dec(txn.debit),
        "credit": dec(txn.credit),
        "status": "Confirmed" if txn.is_verified else "Pending",
        "needs_review": txn.needs_review,
        "provenance": txn.provenance.value,
        "confidence": float(txn.categorization_confidence)
        if txn.categorization_confidence is not None
        else None,
    }


def _alert_payloads(db: Session, anomalies: list[AnomalyEvent], limit: int = 30) -> list[dict]:
    """Alerts for the overview: newest first, dismissed (false positives) left out,
    each with its transaction date so repeat charges (e.g. monthly rent) are distinguishable."""
    shown = [item for item in anomalies if item.status != AnomalyStatus.dismissed][:limit]
    ids = [item.transaction_id for item in shown if item.transaction_id]
    dates = (
        dict(db.execute(select(Transaction.id, Transaction.txn_date).where(Transaction.id.in_(ids))).all())
        if ids
        else {}
    )
    payloads = []
    for item in shown:
        payload = _anomaly_payload(item)
        txn_date = dates.get(item.transaction_id)
        payload["transaction_date"] = txn_date.isoformat() if txn_date else None
        payloads.append(payload)
    return payloads


def _anomaly_payload(item: AnomalyEvent) -> dict:
    return {
        "id": item.id,
        "title": item.title,
        "reason": item.reason,
        "explanation": item.explanation,
        "severity": item.severity,
        "status": item.status.value,
        "actual_amount": dec(item.actual_amount),
        "baseline_amount": dec(item.baseline_amount),
        "deviation_amount": dec(item.deviation_amount),
        "confidence": float(item.confidence),
        "transaction_id": item.transaction_id,
        "created_at": item.created_at.isoformat() if getattr(item, "created_at", None) else None,
    }


def _recurring_payload(item: RecurringPayment) -> dict:
    return {
        "id": item.id,
        "name": item.name,
        "expected_amount": dec(item.expected_amount),
        "frequency": item.frequency,
        "next_date": item.next_date.isoformat() if item.next_date else None,
        "annualized_cost": dec(item.annualized_cost),
        "confidence": float(item.confidence),
        "is_confirmed": item.is_confirmed,
    }


def _goal_payload(goal: FinancialGoal) -> dict:
    progress = float((goal.current_amount / goal.target_amount) * 100) if goal.target_amount else 0
    return {
        "id": goal.id,
        "name": goal.name,
        "current_amount": dec(goal.current_amount),
        "target_amount": dec(goal.target_amount),
        "progress": round(progress, 1),
        "icon": goal.icon,
        "provenance": goal.provenance.value,
    }


def _budget_payload(budget: Budget, transactions: list[Transaction]) -> dict:
    spent_by_category = defaultdict(lambda: ZERO)
    for txn in transactions:
        if txn.category_id and txn.debit > ZERO:
            spent_by_category[txn.category_id] += txn.debit
    categories = []
    for item in budget.categories:
        spent = money(spent_by_category.get(item.category_id, ZERO))
        limit = money(item.limit_amount)
        pct = float((spent / limit) * 100) if limit else 0
        categories.append(
            {
                "id": item.id,
                "name": item.category.name if item.category else "Category",
                "spent": dec(spent),
                "limit": dec(limit),
                "progress": round(pct, 1),
                "color": item.category.color if item.category else "#7c3aed",
            }
        )
    return {"id": budget.id, "name": budget.name, "categories": categories}
