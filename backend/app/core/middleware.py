from __future__ import annotations

import logging
import time
import uuid

from fastapi import HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core import metrics
from app.core.config import get_settings
from app.core.rate_limit import enforce_rate_limit

logger = logging.getLogger("fintwin")


def _route_label(request: Request) -> str:
    """Use the route template (/feedback/{thread_id}) so metrics don't explode per id."""
    route = request.scope.get("route")
    path = getattr(route, "path", None)
    if not path:
        return "unmatched"
    # Routes from the v1 router report paths relative to their mount prefix.
    if request.url.path.startswith("/api/v1/") and not path.startswith("/api/v1"):
        path = "/api/v1" + path
    return path


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        request_id = (request.headers.get("X-Request-ID") or str(uuid.uuid4()))[:64]
        request.state.request_id = request_id
        started = time.perf_counter()
        settings = get_settings()

        # Reject oversized bodies before reading them (Content-Length is checked;
        # chunked uploads are capped again where the body is read).
        length = request.headers.get("content-length")
        if length and length.isdigit() and int(length) > settings.max_request_bytes:
            return self._error(
                request_id,
                413,
                {
                    "code": "payload_too_large",
                    "message": f"Request body exceeds {settings.max_request_bytes // (1024 * 1024)} MiB.",
                },
            )

        try:
            # CORS preflights carry no credentials and must never be throttled,
            # otherwise the browser reports the real request as a network error.
            if request.url.path.startswith("/api/") and request.method != "OPTIONS":
                try:
                    enforce_rate_limit(request)
                except HTTPException as exc:
                    # Raising inside BaseHTTPMiddleware bypasses FastAPI's exception
                    # handlers and surfaces as a 500; answer with a real 429 instead.
                    return self._rate_limited(request, request_id, started, exc)
            response = await call_next(request)
        except Exception:
            metrics.inc(
                "fintwin_http_requests_total",
                {"method": request.method, "route": _route_label(request), "status": "500"},
            )
            logger.exception(
                "request_failed",
                extra={"request_id": request_id, "path": request.url.path, "method": request.method},
            )
            raise
        elapsed = time.perf_counter() - started
        elapsed_ms = round(elapsed * 1000, 2)
        route = _route_label(request)
        metrics.inc(
            "fintwin_http_requests_total",
            {"method": request.method, "route": route, "status": str(response.status_code)},
        )
        metrics.observe("fintwin_http_request_duration_seconds", elapsed, {"route": route})

        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time-ms"] = str(elapsed_ms)
        self._security_headers(response, request, settings.app_env)
        if request.url.path.startswith("/api/"):
            logger.info(
                "request_completed",
                extra={
                    "request_id": request_id,
                    "path": request.url.path,
                    "route": route,
                    "method": request.method,
                    "status": response.status_code,
                    "latency_ms": elapsed_ms,
                },
            )
        return response

    @staticmethod
    def _security_headers(response: Response, request: Request, app_env: str) -> None:
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
        if request.url.path.startswith("/api/"):
            # JSON APIs never need to load anything; financial data must not be cached.
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
            response.headers["Cache-Control"] = "no-store"
        if app_env == "production":
            response.headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains"

    @staticmethod
    def _error(request_id: str, status: int, detail: dict) -> JSONResponse:
        return JSONResponse(
            status_code=status,
            content={"error": {**detail, "request_id": request_id}},
            headers={"X-Request-ID": request_id},
        )

    @staticmethod
    def _rate_limited(request: Request, request_id: str, started: float, exc: HTTPException) -> JSONResponse:
        detail = (
            exc.detail
            if isinstance(exc.detail, dict)
            else {"code": "rate_limited", "message": str(exc.detail)}
        )
        body = {"error": {**detail, "request_id": request_id}}
        headers = {**(exc.headers or {}), "X-Request-ID": request_id}
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        metrics.inc(
            "fintwin_http_requests_total",
            {"method": request.method, "route": "rate_limited", "status": str(exc.status_code)},
        )
        logger.warning(
            "request_rate_limited",
            extra={
                "request_id": request_id,
                "path": request.url.path,
                "method": request.method,
                "status": exc.status_code,
                "latency_ms": elapsed_ms,
                "bucket": detail.get("bucket"),
            },
        )
        return JSONResponse(status_code=exc.status_code, content=body, headers=headers)
