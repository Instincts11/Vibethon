"""Background jobs and platform health for admins."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.api.v1.schemas import JobRequest
from app.core import metrics
from app.core.config import get_settings
from app.core.dependencies import get_current_user, require_admin
from app.core.rate_limit import limiter
from app.core.resilience import breaker_snapshots
from app.database.session import get_db
from app.models.user import User
from app.services import jobs as jobs_service
from app.services.audit import write_audit

router = APIRouter()


@router.post("/jobs", status_code=202)
def jobs_enqueue(
    payload: JobRequest,
    request: Request,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Queue a read-only analytics job; poll GET /jobs/{id} for the result."""
    job = jobs_service.enqueue(db, user, payload.job_type, payload.params)
    write_audit(
        db,
        action="job.enqueue",
        resource_type="job",
        resource_id=job["id"],
        user_id=user.id,
        metadata={"job_type": payload.job_type},
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    return job


@router.get("/jobs")
def jobs_list(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return jobs_service.list_jobs(db, user)


@router.get("/jobs/{job_id}")
def jobs_get(job_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> dict:
    return jobs_service.get_job(db, user, job_id)


@router.get("/admin/platform/health")
def admin_platform_health(db: Session = Depends(get_db), _: User = Depends(require_admin)) -> dict:
    settings = get_settings()
    return {
        "metrics": metrics.summary(),
        "circuit_breakers": breaker_snapshots(),
        "jobs": jobs_service.admin_overview(db),
        "rate_limit_backend": limiter.backend,
        "ai_provider": settings.ai_provider,
        "environment": settings.app_env,
    }


@router.post("/admin/jobs/{job_id}/requeue")
def admin_job_requeue(
    job_id: str, request: Request, db: Session = Depends(get_db), admin: User = Depends(require_admin)
) -> dict:
    job = jobs_service.requeue(db, job_id)
    write_audit(
        db,
        action="job.requeue",
        resource_type="job",
        resource_id=job_id,
        user_id=admin.id,
        actor="admin",
        request_id=getattr(request.state, "request_id", None),
        commit=True,
    )
    return job
