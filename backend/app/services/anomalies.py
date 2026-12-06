"""Statistical anomaly detection (robust z-score / MAD). Isolation Forest deferred."""

from __future__ import annotations

from decimal import Decimal
from statistics import median

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.enums import AnomalyStatus, TransactionType
from app.models.finance import Transaction
from app.models.intelligence import AnomalyEvent
from app.models.user import User
from app.services.audit import write_audit
from app.services.finance import _anomaly_payload
from app.services.serialize import dec


def _mad(values: list[Decimal]) -> Decimal:
    if not values:
        return Decimal("0")
    med = Decimal(str(median(values)))
    deviations = [abs(value - med) for value in values]
    return Decimal(str(median(deviations))) if deviations else Decimal("0")


def detect_amount_anomalies(db: Session, user: User, *, persist: bool = True) -> dict:
    txns = db.scalars(
        select(Transaction)
        .where(Transaction.user_id == user.id, Transaction.transaction_type == TransactionType.debit)
        .order_by(Transaction.txn_date.desc())
        .limit(200)
    ).all()
    amounts = [txn.debit for txn in txns if txn.debit > 0]
    if len(amounts) < 5:
        return {
            "method": "robust_z_score_mad",
            "sample_size": len(amounts),
            "items": [],
            "notes": ["Need at least 5 debit transactions for stable MAD scoring."],
        }

    med = Decimal(str(median(amounts)))
    mad = _mad(amounts)
    # Consistent estimator scale for normal approx
    scale = (mad * Decimal("1.4826")) if mad > 0 else (med * Decimal("0.1") or Decimal("1"))
    flagged: list[dict] = []
    for txn in txns:
        if txn.debit <= 0:
            continue
        score = abs(txn.debit - med) / scale
        if score < Decimal("3.5"):
            continue
        explanation = (
            f"Debit ₹{txn.debit} has robust z-score {float(score):.2f} vs median ₹{med} "
            f"(MAD ₹{mad}). Unusual amount — not automatically fraud."
        )
        item = {
            "transaction_id": txn.id,
            "date": txn.txn_date.isoformat(),
            "description": txn.description,
            "amount": dec(txn.debit),
            "robust_z_score": round(float(score), 3),
            "median": dec(med),
            "mad": dec(mad),
            "severity": "high" if score >= 6 else "medium",
            "explanation": explanation,
        }
        flagged.append(item)
        if persist:
            exists = db.scalar(
                select(AnomalyEvent).where(
                    AnomalyEvent.user_id == user.id,
                    AnomalyEvent.transaction_id == txn.id,
                )
            )
            if exists:
                continue
            db.add(
                AnomalyEvent(
                    user_id=user.id,
                    transaction_id=txn.id,
                    title=f"Unusual amount: {txn.description[:80]}",
                    reason="robust_z_score_mad",
                    baseline_amount=med,
                    actual_amount=txn.debit,
                    deviation_amount=txn.debit - med,
                    confidence=min(Decimal("0.99"), Decimal(str(round(float(score) / 10, 4)))),
                    severity=item["severity"],
                    status=AnomalyStatus.open,
                    explanation=explanation,
                )
            )
    if persist and flagged:
        db.commit()
    return {
        "method": "robust_z_score_mad",
        "sample_size": len(amounts),
        "median": dec(med),
        "mad": dec(mad),
        "items": flagged[:20],
        "notes": [
            "Scores use median absolute deviation (MAD), which is robust to outliers.",
            "Isolation Forest is reserved for denser multi-feature streams.",
            "Flagged items are unusual activity candidates, not confirmed fraud.",
        ],
    }


def list_anomalies(db: Session, user: User) -> dict:
    items = db.scalars(
        select(AnomalyEvent).where(AnomalyEvent.user_id == user.id).order_by(AnomalyEvent.created_at.desc())
    ).all()
    return {"items": [_anomaly_payload(item) for item in items]}


def review_anomaly(db: Session, user: User, anomaly_id: str, status: str) -> dict:
    if status not in {"confirmed", "dismissed", "open"}:
        raise HTTPException(status_code=400, detail="status must be confirmed, dismissed, or open")
    event = db.scalar(select(AnomalyEvent).where(AnomalyEvent.id == anomaly_id, AnomalyEvent.user_id == user.id))
    if event is None:
        raise HTTPException(status_code=404, detail="Anomaly not found")
    event.status = AnomalyStatus(status)
    write_audit(
        db,
        action=f"anomaly.{status}",
        resource_type="anomaly",
        resource_id=event.id,
        user_id=user.id,
        metadata={"title": event.title},
    )
    db.commit()
    db.refresh(event)
    return _anomaly_payload(event)
