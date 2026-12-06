"""Subscription / recurring intelligence over twin ledger + recurring table."""

from __future__ import annotations

from collections import defaultdict
from datetime import date
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.finance import RecurringPayment, Transaction
from app.models.user import User
from app.services.serialize import dec


def subscription_intelligence(db: Session, user: User) -> dict:
    recurring = db.scalars(select(RecurringPayment).where(RecurringPayment.user_id == user.id)).all()
    txns = db.scalars(select(Transaction).where(Transaction.user_id == user.id).order_by(Transaction.txn_date.asc())).all()

    by_merchant: dict[str, list[Transaction]] = defaultdict(list)
    for txn in txns:
        if txn.debit <= 0:
            continue
        name = txn.merchant.canonical_name if txn.merchant else txn.description.split()[0]
        by_merchant[name].append(txn)

    price_increases = []
    forgotten = []
    for name, rows in by_merchant.items():
        if len(rows) < 2:
            continue
        # monthly-ish cadence heuristic: 2+ hits spanning >= 25 days
        span = (rows[-1].txn_date - rows[0].txn_date).days
        if span < 25:
            continue
        amounts = [row.debit for row in rows]
        first, last = amounts[0], amounts[-1]
        if last > first * Decimal("1.05"):
            price_increases.append(
                {
                    "name": name,
                    "previous_amount": dec(first),
                    "latest_amount": dec(last),
                    "increase_pct": round(float((last - first) / first * 100), 2),
                    "explanation": f"{name} rose from ₹{first} to ₹{last} across recurring-like charges.",
                }
            )
        days_since = (date.today() - rows[-1].txn_date).days
        if days_since > 45 and name.lower() not in {"rent", "company"}:
            forgotten.append(
                {
                    "name": name,
                    "last_seen": rows[-1].txn_date.isoformat(),
                    "days_since": days_since,
                    "last_amount": dec(rows[-1].debit),
                    "explanation": f"No recent charge for {name} in {days_since} days — review if still needed.",
                }
            )

    upcoming = []
    annual = Decimal("0")
    for item in recurring:
        annual += item.annualized_cost or Decimal("0")
        upcoming.append(
            {
                "id": item.id,
                "name": item.name,
                "expected_amount": dec(item.expected_amount),
                "next_date": item.next_date.isoformat() if item.next_date else None,
                "annualized_cost": dec(item.annualized_cost),
                "confidence": float(item.confidence),
            }
        )

    return {
        "upcoming": upcoming,
        "price_increases": price_increases[:10],
        "forgotten_candidates": forgotten[:10],
        "forecast_30d": dec(sum((Decimal(i["expected_amount"]) for i in upcoming if i["next_date"]), Decimal("0"))),
        "annualized_commitment": dec(annual),
        "notes": [
            "Price-increase detection compares earliest vs latest debit for similar merchant labels.",
            "Forgotten candidates are inactive merchants with prior recurring-like cadence.",
            "Figures come from authorized twin rows only.",
        ],
    }
