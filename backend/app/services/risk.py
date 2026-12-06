"""Explainable transaction risk scoring (rules + statistical deviation)."""

from __future__ import annotations

from decimal import Decimal
from statistics import median

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import TransactionType
from app.models.finance import Transaction
from app.models.user import User
from app.services.serialize import dec


def score_transactions(db: Session, user: User, limit: int = 25) -> dict:
    txns = db.scalars(
        select(Transaction)
        .where(Transaction.user_id == user.id)
        .order_by(Transaction.txn_date.desc())
        .limit(120)
    ).all()
    debits = [txn.debit for txn in txns if txn.transaction_type == TransactionType.debit and txn.debit > 0]
    med = Decimal(str(median(debits))) if debits else Decimal("0")
    scored = []
    for txn in txns[:limit]:
        reasons: list[str] = []
        score = 0
        amount = txn.debit if txn.debit > 0 else txn.credit
        if txn.debit > 0 and med > 0 and txn.debit >= med * Decimal("3"):
            score += 40
            reasons.append(f"Amount ≥ 3× median debit (₹{med})")
        if txn.needs_review:
            score += 25
            reasons.append("Marked needs_review on twin")
        if txn.categorization_confidence is not None and txn.categorization_confidence < Decimal("0.5"):
            score += 15
            reasons.append("Low categorization confidence")
        if "unknown" in txn.description.lower() or "clinic" in txn.description.lower():
            score += 10
            reasons.append("Suspicious description keywords")
        band = "low"
        if score >= 60:
            band = "high"
        elif score >= 30:
            band = "medium"
        scored.append(
            {
                "transaction_id": txn.id,
                "date": txn.txn_date.isoformat(),
                "description": txn.description,
                "amount": dec(amount),
                "risk_score": score,
                "risk_band": band,
                "reasons": reasons or ["No elevated risk signals"],
                "fraud_confirmed": False,
                "disclaimer": "Unusual activity score — not a fraud determination.",
            }
        )
    scored.sort(key=lambda item: item["risk_score"], reverse=True)
    return {
        "items": scored,
        "notes": [
            "Risk combines amount deviation, review flags, and description heuristics.",
            "Never treats a high score as confirmed fraud without human review.",
        ],
    }
