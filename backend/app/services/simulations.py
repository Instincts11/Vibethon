import json
from datetime import date
from decimal import Decimal

from dateutil.relativedelta import relativedelta
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.money import ZERO, financial_runway, money, net_cash_flow
from app.models.enums import ScenarioType
from app.models.intelligence import FinancialScenario, ScenarioResult
from app.models.user import User
from app.services.audit import write_audit
from app.services.finance import _essential_monthly, compute_overview
from app.services.serialize import dec


def liquidity_payload(db: Session, user: User) -> dict:
    overview = compute_overview(db, user, "last_month")
    kpis = overview["kpis"]
    liquid = Decimal(kpis["liquid_savings"] or "0")
    income = Decimal(kpis["income"] or "0")
    expenses = Decimal(kpis["expenses"] or "0")
    as_of = date.fromisoformat(overview["as_of"])
    essential = _essential_monthly(db, user, as_of)
    discretionary = money(expenses - essential) if expenses > essential else ZERO
    projection = _project_balance(liquid, income, expenses, months=6)
    shortage_months = [point for point in projection if Decimal(point["balance"]) < Decimal("50000")]
    return {
        "available_cash": kpis["liquid_savings"],
        "monthly_inflow": kpis["income"],
        "monthly_outflow": kpis["expenses"],
        "runway_months": kpis["runway_months"],
        "essential_monthly": dec(essential),
        "discretionary_monthly": dec(discretionary),
        "total_monthly": kpis["expenses"],
        "assumptions": [
            "Projection uses last complete month income and expenses as a repeating baseline.",
            "Essential monthly burn uses essential-tagged categories for the same month (falls back only when none are tagged).",
            "Salary is assumed to arrive at month end unless a scenario shifts it.",
            "This is a deterministic model, not a guarantee.",
        ],
        "explanations": [
            f"Starting liquid cash ₹{liquid} + repeating net ₹{income - expenses}/mo.",
            f"Essential burn ₹{essential}/mo drives runway {kpis['runway_months']} months.",
            (
                f"Potential cash pressure in: {', '.join(p['month'] for p in shortage_months)}."
                if shortage_months
                else "No sub-₹50k projected trough in the next 6 months under baseline."
            ),
        ],
        "cash_shortage_alerts": shortage_months,
        "upcoming_recurring": overview.get("upcoming_bills", [])[:5],
        "projection": projection,
        "overview": overview,
    }


def run_scenario(db: Session, user: User, scenario_type: str, delay_days: int = 30, expense_amount: str | None = None) -> dict:
    base = liquidity_payload(db, user)
    liquid = Decimal(base["available_cash"] or "0")
    income = Decimal(base["monthly_inflow"] or "0")
    expenses = Decimal(base["monthly_outflow"] or "0")
    kind = ScenarioType(scenario_type)
    assumptions = list(base["assumptions"])
    monthly_income = income
    extra_expense = ZERO
    income_gap_months = 0

    if kind == ScenarioType.salary_delay:
        assumptions.append(f"Next salary is delayed by {delay_days} days.")
        income_gap_months = 1 if delay_days >= 15 else 0
        delayed_income = ZERO if delay_days >= 30 else income
        projection = _project_balance(liquid, delayed_income, expenses, months=6)
        if delay_days >= 30:
            projection[1]["income"] = dec(income)
            projection[1]["balance"] = dec(Decimal(projection[0]["balance"]) + income - expenses)
            for index in range(2, len(projection)):
                projection[index]["balance"] = dec(Decimal(projection[index - 1]["balance"]) + income - expenses)
    elif kind == ScenarioType.job_loss:
        assumptions.append("Income stops for three months. Essential spending continues.")
        income_gap_months = 3
        projection = []
        balance = liquid
        as_of = date.fromisoformat(base["overview"]["as_of"])
        for index in range(6):
            month_income = ZERO if index < 3 else income
            balance = balance + month_income - expenses
            projection.append(_point(as_of + relativedelta(months=index + 1), month_income, expenses, balance))
    elif kind == ScenarioType.emergency_expense:
        extra_expense = money(expense_amount or "50000")
        assumptions.append(f"A one-time emergency expense of ₹{extra_expense} occurs immediately.")
        projection = _project_balance(liquid - extra_expense, income, expenses, months=6)
    elif kind == ScenarioType.rent_increase:
        extra_expense = money("5000")
        assumptions.append("Rent rises by ₹5,000 per month.")
        projection = _project_balance(liquid, income, expenses + extra_expense, months=6)
        expenses = expenses + extra_expense
    elif kind == ScenarioType.major_purchase:
        extra_expense = money(expense_amount or "200000")
        assumptions.append(f"A major purchase of ₹{extra_expense} is paid from liquid savings.")
        projection = _project_balance(liquid - extra_expense, income, expenses, months=6)
    elif kind == ScenarioType.new_emi:
        extra_expense = money(expense_amount or "12500")
        assumptions.append(f"A new EMI of ₹{extra_expense} is added each month.")
        projection = _project_balance(liquid, income, expenses + extra_expense, months=6)
        expenses = expenses + extra_expense
    else:
        projection = _project_balance(liquid, monthly_income, expenses, months=6)

    end_balance = Decimal(projection[-1]["balance"])
    lowest = min(Decimal(point["balance"]) for point in projection)
    runway = financial_runway(max(lowest, ZERO), Decimal(base["essential_monthly"]))
    risk = "Low"
    if lowest < ZERO:
        risk = "High"
    elif lowest < Decimal("100000"):
        risk = "Moderate"

    payload = {
        "scenario_type": kind.value,
        "delay_days": delay_days,
        "net_impact": dec(end_balance - Decimal(base["projection"][-1]["balance"])),
        "lowest_balance": dec(lowest),
        "runway_after": dec(runway),
        "risk_level": risk,
        "projection": projection,
        "baseline": base["projection"],
        "assumptions": assumptions,
        "explanations": [
            f"Baseline ending balance ₹{base['projection'][-1]['balance']} vs scenario ₹{end_balance}.",
            f"Lowest trough ₹{lowest} → risk band {risk}.",
            "Engine is deterministic Decimal math over the twin snapshot — not market advice.",
        ],
        "data_limitations": [
            "Results are simulated from the current FinTwin snapshot.",
            "They are not a prediction of actual bank balances.",
        ],
        "cashflow": dec(net_cash_flow(income, expenses)),
        "income_gap_months": income_gap_months,
    }
    scenario = FinancialScenario(
        user_id=user.id,
        name=f"{kind.value} simulation",
        scenario_type=kind,
        assumptions_json=json.dumps(assumptions),
    )
    db.add(scenario)
    db.flush()
    db.add(ScenarioResult(scenario_id=scenario.id, payload_json=json.dumps(payload)))
    write_audit(
        db,
        action="scenario.run",
        resource_type="scenario",
        resource_id=scenario.id,
        user_id=user.id,
        metadata={"scenario_type": kind.value, "delay_days": delay_days},
    )
    db.commit()
    payload["scenario_id"] = scenario.id
    return payload


def list_scenarios(db: Session, user: User) -> dict:
    rows = db.scalars(
        select(FinancialScenario)
        .where(FinancialScenario.user_id == user.id)
        .order_by(FinancialScenario.created_at.desc())
        .limit(20)
    ).all()
    items = []
    for row in rows:
        latest = row.results[-1] if row.results else None
        items.append(
            {
                "id": row.id,
                "name": row.name,
                "scenario_type": row.scenario_type.value,
                "created_at": row.created_at.isoformat() if row.created_at else None,
                "result": json.loads(latest.payload_json) if latest else None,
            }
        )
    return {"items": items}


def _project_balance(start_balance: Decimal, income: Decimal, expenses: Decimal, months: int) -> list[dict]:
    as_of = date(2026, 11, 30)
    points = []
    balance = start_balance
    for index in range(months):
        month = as_of + relativedelta(months=index + 1)
        balance = balance + income - expenses
        points.append(_point(month, income, expenses, balance))
    return points


def _point(month: date, income: Decimal, expenses: Decimal, balance: Decimal) -> dict:
    return {
        "month": month.strftime("%b '%y"),
        "date": month.isoformat(),
        "income": dec(income),
        "expenses": dec(expenses),
        "balance": dec(balance),
    }
