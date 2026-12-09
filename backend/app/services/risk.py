"""Explainable transaction risk engine (rules + per-merchant statistics).

Each debit gets a 0–100 score built from independent, named signals. Every
signal that fires adds points *and* a plain-language reason, so a score can
always be traced back to the evidence. Bands: low < 30 ≤ medium < 60 ≤ high.

Signals
-------
amount_vs_history   robust z-score of the amount vs the user's debits (MAD)
amount_vs_merchant  amount ≥ 3× the median for that same merchant (needs 3+ prior)
new_merchant_large  first-ever charge at a merchant and ≥ 2× the overall median
velocity            ≥ 3 debits at the same merchant within 24 hours
duplicate           same merchant + same amount within 48 hours
round_amount        large round amount (multiple of ₹1,000 and ≥ ₹10,000)
review_flag         row is marked needs_review / low categorisation confidence
user_feedback       the user already confirmed an anomaly on this transaction

A high score means *unusual activity worth a look*, never confirmed fraud.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from statistics import median

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import AnomalyStatus, TransactionType
from app.models.finance import Transaction
from app.models.intelligence import AnomalyEvent
from app.models.user import User
from app.services.serialize import dec

WEIGHTS = {
    "amount_vs_history": 30,
    "amount_vs_merchant": 25,
    "new_merchant_large": 20,
    "velocity": 20,
    "duplicate": 25,
    "round_amount": 5,
    "review_flag": 10,
    "user_feedback": 15,
}


def _merchant(txn: Transaction) -> str:
    if txn.merchant is not None:
        return txn.merchant.canonical_name
    return (txn.description.split() or ["unknown"])[0].upper()


def _band(score: int) -> str:
    if score >= 60:
        return "high"
    if score >= 30:
        return "medium"
    return "low"


def score_transactions(db: Session, user: User, limit: int = 25, min_band: str | None = None) -> dict:
    txns = [
        txn
        for txn in db.scalars(
            select(Transaction)
            .where(Transaction.user_id == user.id, Transaction.transaction_type == TransactionType.debit)
            .order_by(Transaction.txn_date.asc(), Transaction.created_at.asc())
            .limit(1000)
        ).all()
        if txn.debit > 0
    ]
    if not txns:
        return {
            "items": [],
            "summary": {"high": 0, "medium": 0, "low": 0, "scored": 0},
            "weights": WEIGHTS,
            "notes": ["No debit history yet."],
        }

    amounts = [txn.debit for txn in txns]
    overall_median = Decimal(str(median(amounts)))
    deviations = [abs(value - overall_median) for value in amounts]
    mad = Decimal(str(median(deviations))) or (overall_median * Decimal("0.1")) or Decimal("1")
    scale = mad * Decimal("1.4826")

    confirmed = set(
        db.scalars(
            select(AnomalyEvent.transaction_id).where(
                AnomalyEvent.user_id == user.id, AnomalyEvent.status == AnomalyStatus.confirmed
            )
        ).all()
    )

    history: dict[str, list[Transaction]] = defaultdict(list)
    scored: list[dict] = []
    for txn in txns:
        name = _merchant(txn)
        prior = history[name]
        signals: list[dict] = []

        def fire(key: str, reason: str, signals: list[dict] = signals) -> None:
            signals.append({"signal": key, "points": WEIGHTS[key], "reason": reason})

        robust_z = float(abs(txn.debit - overall_median) / scale) if scale else 0.0
        if robust_z >= 3.5:
            fire(
                "amount_vs_history",
                f"₹{txn.debit} is {robust_z:.1f} robust deviations from your typical debit (median ₹{overall_median}).",
            )

        if len(prior) >= 3:
            merchant_median = Decimal(str(median(p.debit for p in prior)))
            if merchant_median > 0 and txn.debit >= merchant_median * 3:
                fire(
                    "amount_vs_merchant",
                    f"{(txn.debit / merchant_median):.1f}× your usual ₹{merchant_median} at {name}.",
                )
        elif not prior and txn.debit >= overall_median * 2 and txn.debit >= Decimal("2000"):
            fire(
                "new_merchant_large",
                f"First charge at {name} and {(txn.debit / overall_median):.1f}× your median debit.",
            )

        recent = [p for p in prior if txn.txn_date - p.txn_date <= timedelta(days=1)]
        if len(recent) >= 2:
            fire("velocity", f"{len(recent) + 1} charges at {name} within 24 hours.")

        dupes = [p for p in prior if p.debit == txn.debit and txn.txn_date - p.txn_date <= timedelta(days=2)]
        if dupes:
            fire(
                "duplicate",
                f"Same amount ₹{txn.debit} at {name} on {dupes[-1].txn_date.isoformat()} — possible double charge.",
            )

        if txn.debit >= Decimal("10000") and txn.debit % Decimal("1000") == 0:
            fire("round_amount", f"Large round amount ₹{txn.debit}.")

        if txn.needs_review or (
            txn.categorization_confidence is not None and txn.categorization_confidence < Decimal("0.5")
        ):
            fire("review_flag", "Marked for review or categorised with low confidence.")

        if txn.id in confirmed:
            fire("user_feedback", "You confirmed this as unusual earlier.")

        score = min(100, sum(item["points"] for item in signals))
        scored.append(
            {
                "transaction_id": txn.id,
                "date": txn.txn_date.isoformat(),
                "description": txn.description,
                "merchant": name,
                "amount": dec(txn.debit),
                "risk_score": score,
                "risk_band": _band(score),
                "signals": signals,
                "reasons": [item["reason"] for item in signals] or ["No elevated risk signals."],
                "fraud_confirmed": False,
                "disclaimer": "Unusual-activity score — not a fraud determination.",
            }
        )
        prior.append(txn)

    summary = {"high": 0, "medium": 0, "low": 0, "scored": len(scored)}
    for item in scored:
        summary[item["risk_band"]] += 1

    order = {"low": 0, "medium": 1, "high": 2}
    if min_band in order:
        scored = [item for item in scored if order[item["risk_band"]] >= order[min_band]]
    scored.sort(key=lambda item: (item["risk_score"], item["date"]), reverse=True)
    return {
        "items": scored[:limit],
        "summary": summary,
        "weights": WEIGHTS,
        "notes": [
            "Scores add up named signals; each reason shows the evidence behind its points.",
            "Bands: low < 30 ≤ medium < 60 ≤ high.",
            "A high score is unusual activity worth reviewing — never confirmed fraud.",
        ],
    }
