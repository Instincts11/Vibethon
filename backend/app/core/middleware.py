from __future__ import annotations

import logging
import time
import uuid

from fastapi import HTTPException
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.rate_limit import enforce_rate_limit

logger = logging.getLogger("fintwin")


class RequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next) -> Response:
        request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        request.state.request_id = request_id
        started = time.perf_counter()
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
            logger.exception(
                "request_failed",
                extra={"request_id": request_id, "path": request.url.path, "method": request.method},
            )
            raise
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
        response.headers["X-Request-ID"] = request_id
        response.headers["X-Response-Time-ms"] = str(elapsed_ms)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
        if request.url.path.startswith("/api/"):
            logger.info(
                "request_completed",
                extra={
                    "request_id": request_id,
                    "path": request.url.path,
                    "method": request.method,
                    "status": response.status_code,
                    "latency_ms": elapsed_ms,
                },
            )
        return response

    @staticmethod
    def _rate_limited(request: Request, request_id: str, started: float, exc: HTTPException) -> JSONResponse:
        detail = exc.detail if isinstance(exc.detail, dict) else {"code": "rate_limited", "message": str(exc.detail)}
        body = {"error": {**detail, "request_id": request_id}}
        headers = {**(exc.headers or {}), "X-Request-ID": request_id}
        elapsed_ms = round((time.perf_counter() - started) * 1000, 2)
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
