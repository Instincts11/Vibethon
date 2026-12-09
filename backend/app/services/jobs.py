"""Background job queue backed by the ``background_jobs`` table.

Design (single-node, no broker needed):
* ``enqueue`` writes a queued row and wakes the worker.
* Worker threads claim the oldest due job with a conditional UPDATE
  (``status='queued'`` → ``'running'``), so two workers can't run one job.
* A failing job is retried with exponential backoff + jitter until
  ``max_attempts``; then it lands in ``dead_letter`` for an admin to inspect
  and requeue. Handlers are read-only analytics — they never move money.

Swap for Celery/RQ/Arq later by keeping ``enqueue``/``JOB_HANDLERS`` stable.
"""

from __future__ import annotations

import json
import logging
import threading
import time
from collections.abc import Callable
from datetime import UTC, datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core import metrics
from app.core.config import get_settings
from app.core.resilience import backoff_delay
from app.database.session import SessionLocal
from app.models.platform import JobRecord
from app.models.user import User

logger = logging.getLogger("fintwin.jobs")

JobHandler = Callable[[Session, User, dict], dict]


def _anomaly_scan(db: Session, user: User, params: dict) -> dict:
    from app.services.anomalies import detect_amount_anomalies

    result = detect_amount_anomalies(db, user, method=params.get("method", "ensemble"), persist=True)
    return {"method": result["method"], "sample_size": result["sample_size"], "flagged": len(result["items"])}


def _risk_scan(db: Session, user: User, params: dict) -> dict:
    from app.services.risk import score_transactions

    result = score_transactions(db, user, limit=int(params.get("limit", 50)))
    bands = {"high": 0, "medium": 0, "low": 0}
    for item in result["items"]:
        bands[item["risk_band"]] += 1
    return {"scored": len(result["items"]), "bands": bands}


def _report(db: Session, user: User, params: dict) -> dict:
    from app.services.intelligence import generate_report

    return generate_report(db, user, params.get("report_type", "monthly"))


def _subscription_scan(db: Session, user: User, params: dict) -> dict:
    from app.services.subscriptions import subscription_intelligence

    result = subscription_intelligence(db, user)
    return {
        "upcoming": len(result["upcoming"]),
        "price_increases": len(result["price_increases"]),
        "forgotten_candidates": len(result["forgotten_candidates"]),
        "forecast_30d": result["forecast_30d"],
    }


JOB_HANDLERS: dict[str, JobHandler] = {
    "anomaly_scan": _anomaly_scan,
    "risk_scan": _risk_scan,
    "report": _report,
    "subscription_scan": _subscription_scan,
}


def _payload(job: JobRecord) -> dict:
    return {
        "id": job.id,
        "job_type": job.job_type,
        "status": job.status,
        "attempts": job.attempts,
        "max_attempts": job.max_attempts,
        "params": json.loads(job.params_json or "{}"),
        "result": json.loads(job.result_json) if job.result_json else None,
        "last_error": job.last_error,
        "created_at": job.created_at.isoformat() if job.created_at else None,
        "started_at": job.started_at.isoformat() if job.started_at else None,
        "finished_at": job.finished_at.isoformat() if job.finished_at else None,
    }


def enqueue(db: Session, user: User, job_type: str, params: dict | None = None) -> dict:
    if job_type not in JOB_HANDLERS:
        raise HTTPException(
            status_code=400, detail=f"Unknown job type. Use one of: {', '.join(sorted(JOB_HANDLERS))}."
        )
    job = JobRecord(
        user_id=user.id,
        job_type=job_type,
        params_json=json.dumps(params or {}),
        max_attempts=get_settings().job_max_attempts,
        run_after=datetime.now(UTC),
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    worker.wake()
    return _payload(job)


def get_job(db: Session, user: User, job_id: str) -> dict:
    job = db.scalar(select(JobRecord).where(JobRecord.id == job_id, JobRecord.user_id == user.id))
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found.")
    return _payload(job)


def list_jobs(db: Session, user: User, limit: int = 20) -> dict:
    rows = db.scalars(
        select(JobRecord)
        .where(JobRecord.user_id == user.id)
        .order_by(JobRecord.created_at.desc())
        .limit(limit)
    ).all()
    return {"items": [_payload(row) for row in rows]}


def admin_overview(db: Session) -> dict:
    counts = dict(db.execute(select(JobRecord.status, func.count()).group_by(JobRecord.status)).all())
    dead = db.scalars(
        select(JobRecord)
        .where(JobRecord.status == "dead_letter")
        .order_by(JobRecord.finished_at.desc())
        .limit(10)
    ).all()
    return {
        "counts": {
            status: int(counts.get(status, 0))
            for status in ("queued", "running", "succeeded", "failed", "dead_letter")
        },
        "dead_letter": [_payload(job) for job in dead],
        "worker_alive": worker.alive(),
    }


def requeue(db: Session, job_id: str) -> dict:
    job = db.get(JobRecord, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Job not found.")
    if job.status != "dead_letter":
        raise HTTPException(status_code=409, detail="Only dead-letter jobs can be requeued.")
    job.status = "queued"
    job.attempts = 0
    job.last_error = None
    job.run_after = datetime.now(UTC)
    db.commit()
    worker.wake()
    return _payload(job)


def _claim(db: Session) -> JobRecord | None:
    now = datetime.now(UTC)
    candidate = db.scalar(
        select(JobRecord)
        .where(JobRecord.status.in_(("queued", "failed")), JobRecord.run_after <= now)
        .order_by(JobRecord.run_after.asc())
        .limit(1)
    )
    if candidate is None:
        return None
    claimed = db.execute(
        update(JobRecord)
        .where(JobRecord.id == candidate.id, JobRecord.status == candidate.status)
        .values(status="running", started_at=now, attempts=JobRecord.attempts + 1)
    )
    db.commit()
    if claimed.rowcount != 1:
        return None  # another worker won the race
    db.refresh(candidate)
    return candidate


def run_once(db: Session | None = None, *, sleep_ok: bool = True) -> str | None:
    """Claim and run one due job. Returns its final status, or None if idle."""
    own = db is None
    db = db or SessionLocal()
    try:
        job = _claim(db)
        if job is None:
            return None
        started = time.perf_counter()
        user = db.get(User, job.user_id)
        try:
            if user is None:
                raise RuntimeError("Job owner no longer exists.")
            result = JOB_HANDLERS[job.job_type](db, user, json.loads(job.params_json or "{}"))
            job.status = "succeeded"
            job.result_json = json.dumps(result, default=str)
            job.last_error = None
        except Exception as exc:  # noqa: BLE001 — every failure must be recorded, never lost
            db.rollback()
            job = db.get(JobRecord, job.id)
            assert job is not None
            job.last_error = f"{type(exc).__name__}: {str(exc)[:400]}"
            if job.attempts >= job.max_attempts:
                job.status = "dead_letter"
                logger.error("job_dead_lettered", extra={"job_id": job.id, "job_type": job.job_type})
            else:
                job.status = "failed"
                delay = max(1.0, backoff_delay(job.attempts, base=2.0, cap=60.0)) if sleep_ok else 0.0
                job.run_after = datetime.now(UTC) + timedelta(seconds=delay)
        job.finished_at = datetime.now(UTC)
        db.commit()
        elapsed = time.perf_counter() - started
        metrics.inc("fintwin_jobs_total", {"job_type": job.job_type, "status": job.status})
        metrics.observe("fintwin_job_duration_seconds", elapsed, {"job_type": job.job_type})
        return job.status
    finally:
        if own:
            db.close()


def recover_interrupted(db: Session | None = None) -> int:
    """Put jobs left ``running`` by a crashed/restarted process back on the queue.

    Workers are in-process, so at startup nothing can legitimately still be running.
    The attempt that was interrupted still counts towards ``max_attempts``.
    """
    owns = db is None
    db = db or SessionLocal()
    try:
        result = db.execute(
            update(JobRecord)
            .where(JobRecord.status == "running")
            .values(
                status="queued", run_after=datetime.now(UTC), last_error="Interrupted by restart; requeued."
            )
        )
        db.commit()
        if result.rowcount:
            logger.warning("Requeued %s interrupted job(s)", result.rowcount)
        return int(result.rowcount or 0)
    finally:
        if owns:
            db.close()


class _Worker:
    def __init__(self) -> None:
        self._event = threading.Event()
        self._stop = threading.Event()
        self._threads: list[threading.Thread] = []

    def start(self, count: int) -> None:
        if self._threads or count <= 0:
            return
        self._stop.clear()
        try:
            recover_interrupted()
        except Exception:
            logger.exception("Job recovery failed")
        for index in range(count):
            thread = threading.Thread(target=self._loop, name=f"fintwin-job-{index}", daemon=True)
            thread.start()
            self._threads.append(thread)

    def stop(self) -> None:
        self._stop.set()
        self._event.set()
        for thread in self._threads:
            thread.join(timeout=2)
        self._threads = []

    def wake(self) -> None:
        self._event.set()

    def alive(self) -> bool:
        return any(thread.is_alive() for thread in self._threads)

    def _loop(self) -> None:
        while not self._stop.is_set():
            try:
                status = run_once()
                self._report_queue_depth()
            except Exception:
                logger.exception("job_worker_error")
                status = None
            if status is None:
                self._event.wait(timeout=2.0)
                self._event.clear()

    @staticmethod
    def _report_queue_depth() -> None:
        db = SessionLocal()
        try:
            depth = db.scalar(
                select(func.count()).select_from(JobRecord).where(JobRecord.status.in_(("queued", "failed")))
            )
            metrics.set_gauge("fintwin_jobs_in_queue", float(depth or 0))
        finally:
            db.close()


worker = _Worker()
