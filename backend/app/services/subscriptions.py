"""Subscription & recurring-payment intelligence from the user's own ledger.

Detection: debits are grouped by merchant; a group is *recurring* when it has
3+ charges whose gaps are regular (median gap 6–9 days → weekly, 25–35 →
monthly, 350–380 → yearly) and amounts stay within ±25% of their median.

For each recurring series we derive:
* next expected date = last charge + median gap (a forecast, labelled as such)
* price change = latest charge vs the median of the earlier ones (≥ 5% flags it)
* possibly forgotten = still being charged, low value, and you have many subs
  (a nudge to review — we can't know if a service is unused)
* stopped = no charge for > 1.5× the usual gap (may be cancelled or failing)

Stored ``RecurringPayment`` rows are merged in so nothing the user set up is lost.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal
from itertools import pairwise
from statistics import median

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.finance import RecurringPayment, Transaction
from app.models.user import User
from app.services.serialize import dec

_CADENCES = (("weekly", 6, 9, 52), ("monthly", 25, 35, 12), ("yearly", 350, 380, 1))
_NOT_SUBSCRIPTIONS = {"rent", "company payroll", "emi"}


def _merchant(txn: Transaction) -> str:
    if txn.merchant is not None:
        return txn.merchant.canonical_name
    return (txn.description.split() or ["unknown"])[0].title()


def _cadence(gaps: list[int]) -> tuple[str, int] | None:
    if not gaps:
        return None
    gap = median(gaps)
    for name, low, high, per_year in _CADENCES:
        if low <= gap <= high and all(low * 0.6 <= g <= high * 1.4 for g in gaps):
            return name, per_year
    return None


def detect_recurring(txns: list[Transaction], today: date) -> list[dict]:
    groups: dict[str, list[Transaction]] = defaultdict(list)
    for txn in txns:
        if txn.debit > 0:
            groups[_merchant(txn)].append(txn)
    series = []
    for name, rows in groups.items():
        rows.sort(key=lambda txn: txn.txn_date)
        if len(rows) < 3:
            continue
        gaps = [(b.txn_date - a.txn_date).days for a, b in pairwise(rows)]
        cadence = _cadence(gaps)
        if cadence is None:
            continue
        amounts = [row.debit for row in rows]
        typical = Decimal(str(median(amounts)))
        if typical <= 0 or any(abs(amount - typical) > typical * Decimal("0.25") for amount in amounts[:-1]):
            continue
        cadence_name, per_year = cadence
        gap_days = round(median(gaps))
        last = rows[-1]
        earlier = Decimal(str(median(amounts[:-1])))
        change_pct = float((last.debit - earlier) / earlier * 100) if earlier else 0.0
        days_since = (today - last.txn_date).days
        series.append(
            {
                "name": name,
                "cadence": cadence_name,
                "gap_days": gap_days,
                "charges": len(rows),
                "typical_amount": dec(typical),
                "latest_amount": dec(last.debit),
                "previous_typical": dec(earlier),
                "change_pct": round(change_pct, 2),
                "last_charged": last.txn_date.isoformat(),
                "days_since": days_since,
                "next_expected": (last.txn_date + timedelta(days=gap_days)).isoformat(),
                "annualized_cost": dec(last.debit * per_year),
                "stopped": days_since > gap_days * 1.5,
                "is_subscription": name.lower() not in _NOT_SUBSCRIPTIONS,
            }
        )
    return series


def subscription_intelligence(db: Session, user: User) -> dict:
    recurring = db.scalars(select(RecurringPayment).where(RecurringPayment.user_id == user.id)).all()
    txns = db.scalars(
        select(Transaction).where(Transaction.user_id == user.id).order_by(Transaction.txn_date.asc())
    ).all()
    today = max((txn.txn_date for txn in txns), default=date.today())
    detected = detect_recurring(list(txns), today)

    price_increases = [
        {
            "name": item["name"],
            "previous_amount": item["previous_typical"],
            "latest_amount": item["latest_amount"],
            "increase_pct": item["change_pct"],
            "explanation": (
                f"{item['name']} charged ₹{item['latest_amount']} last time vs a usual ₹{item['previous_typical']} "
                f"(+{item['change_pct']}%)."
            ),
        }
        for item in detected
        if item["change_pct"] >= 5 and not item["stopped"]
    ]
    active_subs = [item for item in detected if item["is_subscription"] and not item["stopped"]]
    forgotten = (
        [
            {
                "name": item["name"],
                "last_seen": item["last_charged"],
                "days_since": item["days_since"],
                "last_amount": item["latest_amount"],
                "annualized_cost": item["annualized_cost"],
                "explanation": (
                    f"{item['name']} costs ₹{item['annualized_cost']} a year across {item['charges']} {item['cadence']} charges. "
                    "Still using it? Small recurring charges are easy to forget."
                ),
            }
            for item in sorted(active_subs, key=lambda entry: Decimal(entry["annualized_cost"]))
            if Decimal(item["latest_amount"]) <= Decimal("1500")
        ][:5]
        if len(active_subs) >= 2
        else []
    )
    stopped = [
        {
            "name": item["name"],
            "last_seen": item["last_charged"],
            "days_since": item["days_since"],
            "explanation": f"No {item['name']} charge for {item['days_since']} days (usually every {item['gap_days']}). Cancelled, or did a payment fail?",
        }
        for item in detected
        if item["stopped"]
    ]

    # Upcoming = stored recurring rows + detected series not already stored.
    stored_names = {row.name.lower() for row in recurring}
    upcoming = [
        {
            "id": row.id,
            "name": row.name,
            "expected_amount": dec(row.expected_amount),
            "next_date": row.next_date.isoformat() if row.next_date else None,
            "annualized_cost": dec(row.annualized_cost),
            "confidence": float(row.confidence),
            "source": "stored",
        }
        for row in recurring
    ]
    for item in detected:
        if item["stopped"] or item["name"].lower() in stored_names:
            continue
        upcoming.append(
            {
                "id": None,
                "name": item["name"],
                "expected_amount": item["latest_amount"],
                "next_date": item["next_expected"],
                "annualized_cost": item["annualized_cost"],
                "confidence": round(min(0.95, 0.5 + item["charges"] * 0.08), 2),
                "source": "detected",
            }
        )
    upcoming.sort(key=lambda entry: entry["next_date"] or "9999")
    horizon = today + timedelta(days=30)
    forecast_30d = sum(
        (
            Decimal(entry["expected_amount"])
            for entry in upcoming
            if entry["next_date"] and entry["next_date"] <= horizon.isoformat()
        ),
        Decimal("0"),
    )
    annual = sum((Decimal(entry["annualized_cost"] or "0") for entry in upcoming), Decimal("0"))

    return {
        "as_of": today.isoformat(),
        "detected": detected,
        "upcoming": upcoming,
        "price_increases": price_increases[:10],
        "forgotten_candidates": forgotten,
        "stopped": stopped[:10],
        "forecast_30d": dec(forecast_30d),
        "annualized_commitment": dec(annual),
        "notes": [
            "Recurring = 3+ charges at one merchant with a regular gap (weekly, monthly or yearly) and steady amounts.",
            "Next dates are forecasts from the usual gap, not bank-confirmed schedules.",
            "Price changes compare the latest charge with the typical earlier charge.",
            "Figures come only from your own imported or stored records.",
        ],
    }
