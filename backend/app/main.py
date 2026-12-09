import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Header, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse
from sqlalchemy import event
from sqlalchemy.orm.exc import StaleDataError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.api.v1.router import router as v1_router
from app.core import metrics
from app.core.config import get_settings
from app.core.logging_config import configure_logging
from app.core.middleware import RequestContextMiddleware
from app.database.session import Base, SessionLocal, engine, ensure_schema, ensure_user_columns
from app.models import platform as _platform_models  # noqa: F401 — register tables
from app.models.platform import AuditImmutableError
from app.services import jobs as jobs_service
from app.services.seed import seed_demo

settings = get_settings()
configure_logging(settings.log_format, settings.log_level)
logger = logging.getLogger("fintwin")


@event.listens_for(engine, "before_cursor_execute")
def _query_started(conn, cursor, statement, parameters, context, executemany):  # noqa: ANN001, ARG001
    conn.info.setdefault("query_start", []).append(time.perf_counter())


@event.listens_for(engine, "after_cursor_execute")
def _query_finished(conn, cursor, statement, parameters, context, executemany):  # noqa: ANN001, ARG001
    started = conn.info.get("query_start", [])
    if started:
        verb = (statement.split(None, 1)[0] if statement else "other").lower()
        metrics.observe(
            "fintwin_db_query_duration_seconds", time.perf_counter() - started.pop(), {"statement": verb}
        )


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_user_columns()
    ensure_schema()
    db = SessionLocal()
    try:
        seed_demo(db)
    finally:
        db.close()
    jobs_service.worker.start(settings.job_workers)
    yield
    jobs_service.worker.stop()


app = FastAPI(
    title=settings.app_name,
    version="0.3.0",
    lifespan=lifespan,
    description="FinTwin AI — digital twin finance APIs with deterministic intelligence.",
)
# Starlette runs the last-added middleware first. Keep CORS outermost so every
# response (including 429s from RequestContextMiddleware) carries CORS headers.
app.add_middleware(RequestContextMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Retry-After", "X-Request-ID"],
)
app.include_router(v1_router, prefix="/api/v1")


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(request: Request, exc: StarletteHTTPException):
    detail = exc.detail
    if isinstance(detail, dict):
        body = {"error": detail}
    else:
        body = {"error": {"code": "http_error", "message": str(detail)}}
    headers = dict(exc.headers or {})
    request_id = getattr(request.state, "request_id", None)
    if request_id:
        headers["X-Request-ID"] = request_id
        body["error"]["request_id"] = request_id
    return JSONResponse(status_code=exc.status_code, content=body, headers=headers)


@app.exception_handler(StaleDataError)
async def stale_data_handler(request: Request, exc: StaleDataError):
    # Optimistic lock lost: another request changed the same account first.
    metrics.inc("fintwin_optimistic_lock_conflicts_total")
    return JSONResponse(
        status_code=409,
        content={
            "error": {
                "code": "conflict",
                "message": "This record was changed by another request. Reload and try again.",
                "request_id": getattr(request.state, "request_id", None),
            }
        },
    )


@app.exception_handler(AuditImmutableError)
async def audit_immutable_handler(request: Request, exc: AuditImmutableError):
    return JSONResponse(
        status_code=409,
        content={
            "error": {
                "code": "audit_immutable",
                "message": "Audit records cannot be changed.",
                "request_id": getattr(request.state, "request_id", None),
            }
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    # Never leak stack traces, SQL or values to clients; the request id links to the log line.
    logger.exception(
        "unhandled_error",
        extra={"request_id": getattr(request.state, "request_id", None), "path": request.url.path},
    )
    return JSONResponse(
        status_code=500,
        content={
            "error": {
                "code": "internal_error",
                "message": "Something went wrong. Please try again.",
                "request_id": getattr(request.state, "request_id", None),
            }
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "error": {
                "code": "validation_error",
                "message": "Request validation failed.",
                "details": exc.errors(),
                "request_id": getattr(request.state, "request_id", None),
            }
        },
    )


@app.get("/")
def root() -> dict:
    return {
        "name": settings.app_name,
        "status": "ok",
        "version": "0.3.0",
        "health": "/health",
        "ready": "/ready",
        "docs": "/docs",
        "api": "/api/v1",
    }


@app.get("/health")
def root_health() -> dict:
    return {"status": "ok"}


@app.get("/metrics", include_in_schema=False)
def prometheus_metrics(authorization: str | None = Header(default=None)):
    """Prometheus text format. Set METRICS_TOKEN to require `Authorization: Bearer <token>`."""
    token = settings.metrics_token
    if token and authorization != f"Bearer {token}":
        return JSONResponse(
            status_code=401, content={"error": {"code": "unauthorized", "message": "Metrics token required."}}
        )
    return PlainTextResponse(metrics.render_prometheus(), media_type="text/plain; version=0.0.4")


@app.get("/ready")
def ready():
    from sqlalchemy import text

    db = SessionLocal()
    try:
        db.execute(text("SELECT 1"))
        return {
            "status": "ready",
            "database": "ok",
            "job_worker": "alive" if jobs_service.worker.alive() else "stopped",
        }
    except Exception:  # noqa: BLE001 — readiness must not leak internals
        return JSONResponse(status_code=503, content={"status": "not_ready", "database": "error"})
    finally:
        db.close()
