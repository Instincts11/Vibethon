"""CSV statement preview and idempotent commit."""

from fastapi import APIRouter, Depends, File, Header, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

from app.api.v1.schemas import ImportCommitRequest
from app.core.config import get_settings
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.ingestion.csv_parser import parse_csv_text
from app.models.user import User
from app.services.audit import write_audit
from app.services.idempotency import complete_idempotent, lookup_or_start
from app.services.writes import commit_import

router = APIRouter()


@router.post("/imports")
async def imports(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    if not file.filename:
        raise HTTPException(status_code=400, detail="A file is required.")
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400, detail="Only CSV import is enabled in this stage. PDF lands next."
        )
    limit = get_settings().max_request_bytes
    data = await file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status_code=413, detail="File is too large.")
    raw = data.decode("utf-8", errors="replace")
    try:
        parsed = parse_csv_text(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    parsed["filename"] = file.filename
    parsed["user_id"] = user.id
    parsed["status"] = "preview"
    kind = parsed.get("kind") or "statement"
    parsed["notes"] = (
        "Twin pack preview (goals/assets/liabilities/budgets). Commit to fill those Finances cards."
        if kind == "twin_pack"
        else "Statement preview ready. Commit to save ledger rows into the twin."
    )
    return parsed


@router.post("/imports/commit")
def imports_commit(
    payload: ImportCommitRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
) -> dict:
    if not payload.records:
        raise HTTPException(status_code=400, detail="No records to commit.")
    started = lookup_or_start(
        db,
        user,
        key=idempotency_key,
        method="POST",
        path=str(request.url.path),
    )
    if started and started[0] == "replay":
        return started[1]  # type: ignore[return-value]
    record = started[1] if started else None  # type: ignore[index]
    result = commit_import(
        db,
        user,
        account_id=payload.account_id,
        records=payload.records,
        filename=payload.filename,
        kind=payload.kind,
    )
    write_audit(
        db,
        action="import.commit",
        resource_type="import_batch",
        resource_id=str(result.get("batch_id")),
        user_id=user.id,
        metadata={"inserted": result.get("inserted"), "kind": payload.kind or result.get("kind")},
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    if record is not None and not isinstance(record, dict):
        complete_idempotent(db, record, 200, result)
        db.commit()
    return result
