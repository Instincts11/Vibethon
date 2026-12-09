"""Explainable statistical anomaly detection over a user's own debits.

Three detectors, usable alone or as an ensemble:

* ``mad``  — robust z-score using the median absolute deviation (|z| ≥ 3.5).
  Resistant to the very outliers it hunts for.
* ``zscore`` — classic mean / standard-deviation z-score (|z| ≥ 3). Easy to
  explain, but a single huge charge inflates the std-dev.
* ``isolation_forest`` — scikit-learn Isolation Forest on three features:
  log(amount), amount relative to the merchant's median, and day-of-month.
  Catches "normal amount, unusual for this merchant" cases the 1-D tests miss.

``ensemble`` flags a debit when at least two detectors agree (or MAD alone
is extreme, |z| ≥ 6). Every flag carries the per-method evidence. A flag is an
*unusual activity candidate*, never confirmed fraud: users confirm or dismiss.
"""

from __future__ import annotations

import math
from collections import defaultdict
from decimal import Decimal
from statistics import mean, median, pstdev

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import metrics
from app.models.enums import AnomalyStatus, TransactionType
from app.models.finance import Transaction
from app.models.intelligence import AnomalyEvent
from app.models.user import User
from app.services.audit import write_audit
from app.services.finance import _anomaly_payload
from app.services.serialize import dec

METHODS = ("mad", "zscore", "isolation_forest", "ensemble")
MIN_SAMPLE = 5
MIN_SAMPLE_FOREST = 20


def _mad(values: list[Decimal]) -> Decimal:
    if not values:
        return Decimal("0")
    med = Decimal(str(median(values)))
    deviations = [abs(value - med) for value in values]
    return Decimal(str(median(deviations))) if deviations else Decimal("0")


def _merchant_key(txn: Transaction) -> str:
    if txn.merchant is not None:
        return txn.merchant.canonical_name
    return (txn.description.split() or ["unknown"])[0].upper()


def _mad_scores(amounts: list[Decimal]) -> tuple[list[float], Decimal, Decimal]:
    med = Decimal(str(median(amounts)))
    mad = _mad(amounts)
    scale = (mad * Decimal("1.4826")) if mad > 0 else (med * Decimal("0.1") or Decimal("1"))
    return [float(abs(value - med) / scale) for value in amounts], med, mad


def _z_scores(amounts: list[Decimal]) -> tuple[list[float], float, float]:
    floats = [float(value) for value in amounts]
    mu = mean(floats)
    sigma = pstdev(floats) or 1.0
    return [abs(value - mu) / sigma for value in floats], mu, sigma


def _forest_flags(txns: list[Transaction]) -> tuple[list[bool], list[float], str | None]:
    """Return (is_outlier, normalised_score 0..1, note)."""
    if len(txns) < MIN_SAMPLE_FOREST:
        return [False] * len(txns), [0.0] * len(txns), f"Isolation Forest needs ≥{MIN_SAMPLE_FOREST} debits."
    try:
        import numpy as np
    except Exception:  # noqa: BLE001 — optional dependency at runtime
        return [False] * len(txns), [0.0] * len(txns), "NumPy unavailable; Isolation Forest skipped."
    engine_note = None
    try:
        from sklearn.ensemble import IsolationForest

        engine = "scikit-learn"
    except Exception:  # noqa: BLE001 — compiled extension blocked or missing
        IsolationForest = None  # type: ignore[assignment]
        engine = "numpy"
        engine_note = "Isolation Forest ran on the built-in NumPy implementation (scikit-learn unavailable)."

    by_merchant: dict[str, list[float]] = defaultdict(list)
    for txn in txns:
        by_merchant[_merchant_key(txn)].append(float(txn.debit))
    merchant_median = {key: median(values) for key, values in by_merchant.items()}
    features = np.array(
        [
            [
                math.log1p(float(txn.debit)),
                float(txn.debit) / max(merchant_median[_merchant_key(txn)], 1.0),
                txn.txn_date.day / 31.0,
            ]
            for txn in txns
        ]
    )
    # Deterministic: fixed seed, so the same ledger always yields the same flags.
    if engine == "scikit-learn":
        try:
            model = IsolationForest(n_estimators=150, contamination="auto", random_state=7)
            model.fit(features)
            raw = -model.score_samples(features)  # higher = more anomalous (~0.3 … 0.8)
            predictions = model.predict(features)
        except Exception:  # noqa: BLE001 — e.g. a blocked compiled submodule loaded lazily
            engine = "numpy"
            engine_note = (
                "Isolation Forest ran on the built-in NumPy implementation (scikit-learn failed to run)."
            )
    if engine == "numpy":
        from app.services.isolation_forest import SimpleIsolationForest

        fallback = SimpleIsolationForest(n_estimators=150, random_state=7).fit(features)
        raw = fallback.score_samples(features)
        predictions = fallback.predict(features)
    low, high = float(raw.min()), float(raw.max())
    span = (high - low) or 1.0
    scores = [(float(value) - low) / span for value in raw]
    # Require a clear margin as well as the model's vote, to keep flags meaningful.
    flags = [bool(pred == -1 and score >= 0.75) for pred, score in zip(predictions, scores, strict=True)]
    return flags, scores, engine_note


def detect_amount_anomalies(
    db: Session, user: User, *, method: str = "ensemble", persist: bool = True
) -> dict:
    if method not in METHODS:
        raise HTTPException(status_code=400, detail=f"method must be one of: {', '.join(METHODS)}")
    metrics.inc("fintwin_anomaly_scans_total", {"method": method})
    txns = [
        txn
        for txn in db.scalars(
            select(Transaction)
            .where(Transaction.user_id == user.id, Transaction.transaction_type == TransactionType.debit)
            .order_by(Transaction.txn_date.desc())
            .limit(400)
        ).all()
        if txn.debit > 0
    ]
    amounts = [txn.debit for txn in txns]
    base = {"method": method, "sample_size": len(amounts)}
    if len(amounts) < MIN_SAMPLE:
        return {
            **base,
            "items": [],
            "notes": [f"Need at least {MIN_SAMPLE} debit transactions for stable scoring."],
        }

    mad_scores, med, mad = _mad_scores(amounts)
    z_scores, mu, sigma = _z_scores(amounts)
    forest_flags, forest_scores, forest_note = (
        _forest_flags(txns)
        if method in ("isolation_forest", "ensemble")
        else ([False] * len(txns), [0.0] * len(txns), None)
    )

    flagged: list[dict] = []
    for index, txn in enumerate(txns):
        votes = {
            "mad": mad_scores[index] >= 3.5,
            "zscore": z_scores[index] >= 3.0,
            "isolation_forest": forest_flags[index],
        }
        hit = (
            (sum(votes.values()) >= 2 or mad_scores[index] >= 6.0) if method == "ensemble" else votes[method]
        )
        if not hit:
            continue

        reasons: list[str] = []
        if votes["mad"]:
            reasons.append(f"robust z-score {mad_scores[index]:.1f} vs median ₹{med} (MAD ₹{mad})")
        if votes["zscore"]:
            reasons.append(f"{z_scores[index]:.1f} standard deviations from the mean ₹{mu:,.0f}")
        if votes["isolation_forest"]:
            reasons.append(
                f"Isolation Forest isolates it quickly (score {forest_scores[index]:.2f}) given its merchant and timing"
            )
        severity = "high" if mad_scores[index] >= 6.0 or sum(votes.values()) == 3 else "medium"
        explanation = (
            f"Debit ₹{txn.debit} at {_merchant_key(txn)} looks unusual: "
            + "; ".join(reasons)
            + ". Unusual activity — not a fraud determination."
        )
        item = {
            "transaction_id": txn.id,
            "date": txn.txn_date.isoformat(),
            "description": txn.description,
            "merchant": _merchant_key(txn),
            "amount": dec(txn.debit),
            "robust_z_score": round(mad_scores[index], 3),
            "z_score": round(z_scores[index], 3),
            "isolation_score": round(forest_scores[index], 3),
            "votes": votes,
            "median": dec(med),
            "mad": dec(mad),
            "severity": severity,
            "explanation": explanation,
        }
        flagged.append(item)
        if persist:
            exists = db.scalar(
                select(AnomalyEvent).where(
                    AnomalyEvent.user_id == user.id, AnomalyEvent.transaction_id == txn.id
                )
            )
            if exists:
                item["anomaly_id"] = exists.id
                item["status"] = exists.status.value
                continue
            event = AnomalyEvent(
                user_id=user.id,
                transaction_id=txn.id,
                title=f"Unusual amount: {txn.description[:80]}",
                reason=f"stat_{method}",
                baseline_amount=med,
                actual_amount=txn.debit,
                deviation_amount=txn.debit - med,
                confidence=min(
                    Decimal("0.99"),
                    Decimal(str(round(max(mad_scores[index] / 10, sum(votes.values()) / 3), 4))),
                ),
                severity=severity,
                status=AnomalyStatus.open,
                explanation=explanation,
            )
            db.add(event)
            db.flush()
            item["anomaly_id"] = event.id
            item["status"] = "open"
    if persist and flagged:
        write_audit(
            db,
            action="anomaly.scan",
            resource_type="anomaly",
            user_id=user.id,
            metadata={"method": method, "flagged": len(flagged)},
        )
        db.commit()

    flagged.sort(key=lambda item: (item["severity"] == "high", item["robust_z_score"]), reverse=True)
    notes = [
        "MAD (median absolute deviation) is robust to the outliers it looks for.",
        "Z-score is shown for comparison; a single huge charge inflates its baseline.",
        "Isolation Forest uses amount, amount vs. that merchant's median, and day of month.",
        "Flags are unusual activity candidates, not confirmed fraud — confirm or dismiss each one.",
    ]
    if forest_note:
        notes.append(forest_note)
    return {
        **base,
        "median": dec(med),
        "mad": dec(mad),
        "mean": f"{mu:.2f}",
        "std_dev": f"{sigma:.2f}",
        "items": flagged[:25],
        "notes": notes,
    }


def list_anomalies(db: Session, user: User, status: str | None = None) -> dict:
    query = select(AnomalyEvent).where(AnomalyEvent.user_id == user.id)
    if status:
        try:
            query = query.where(AnomalyEvent.status == AnomalyStatus(status))
        except ValueError as exc:
            raise HTTPException(
                status_code=400, detail="status must be open, confirmed or dismissed"
            ) from exc
    items = db.scalars(query.order_by(AnomalyEvent.created_at.desc())).all()
    return {"items": [_anomaly_payload(item) for item in items]}


def review_anomaly(db: Session, user: User, anomaly_id: str, status: str) -> dict:
    if status not in {"confirmed", "dismissed", "open"}:
        raise HTTPException(status_code=400, detail="status must be confirmed, dismissed, or open")
    # Ownership is part of the lookup: another user's id behaves exactly like a missing one (no IDOR).
    event = db.scalar(
        select(AnomalyEvent).where(AnomalyEvent.id == anomaly_id, AnomalyEvent.user_id == user.id)
    )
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
