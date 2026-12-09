import json
from typing import Any, Literal

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.platform import IdempotencyRecord
from app.models.user import User

IdempotencyMode = Literal["replay", "new"]


def lookup_or_start(
    db: Session,
    user: User,
    *,
    key: str | None,
    method: str,
    path: str,
) -> tuple[IdempotencyMode, IdempotencyRecord | dict[str, Any]] | None:
    """Return None when no key; ('replay', payload) or ('new', record)."""
    if not key:
        return None
    key = key.strip()[:128]
    if not key:
        return None
    existing = db.scalar(
        select(IdempotencyRecord).where(IdempotencyRecord.user_id == user.id, IdempotencyRecord.key == key)
    )
    if existing:
        if existing.status_code == 202:
            raise HTTPException(
                status_code=409, detail="A request with this Idempotency-Key is still processing."
            )
        return "replay", json.loads(existing.response_json)
    record = IdempotencyRecord(
        user_id=user.id,
        key=key,
        method=method,
        path=path,
        status_code=202,
        response_json=json.dumps({"status": "pending"}),
    )
    db.add(record)
    db.flush()
    return "new", record


def complete_idempotent(
    db: Session, record: IdempotencyRecord | None, status_code: int, payload: dict[str, Any]
) -> None:
    if record is None:
        return
    record.status_code = status_code
    record.response_json = json.dumps(payload)
    db.add(record)
