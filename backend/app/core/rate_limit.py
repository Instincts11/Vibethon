"""In-process sliding-window rate limiter (Redis-ready interface)."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request

from app.core.config import get_settings


class RateLimiter:
    def __init__(self) -> None:
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def hit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        now = time.monotonic()
        with self._lock:
            bucket = self._events[key]
            cutoff = now - window_seconds
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= limit:
                retry = int(window_seconds - (now - bucket[0])) + 1
                return False, max(retry, 1)
            bucket.append(now)
            return True, 0


limiter = RateLimiter()


def classify_path(path: str) -> str:
    if "/auth/" in path:
        return "auth"
    if any(token in path for token in ("/imports", "/transactions", "/accounts", "/goals", "/scenarios")):
        return "financial_write"
    if "/intelligence/" in path or "/reports/" in path:
        return "ai"
    return "general"


def enforce_rate_limit(request: Request, user_id: str | None = None) -> None:
    settings = get_settings()
    bucket = classify_path(request.url.path)
    limits = {
        "auth": (settings.rate_limit_auth, settings.rate_limit_window_seconds),
        "financial_write": (settings.rate_limit_financial, settings.rate_limit_window_seconds),
        "ai": (settings.rate_limit_ai, settings.rate_limit_window_seconds),
        "general": (settings.rate_limit_general, settings.rate_limit_window_seconds),
    }
    limit, window = limits[bucket]
    identity = user_id or (request.client.host if request.client else "anonymous")
    key = f"{bucket}:{identity}:{request.url.path}"
    ok, retry_after = limiter.hit(key, limit, window)
    if not ok:
        raise HTTPException(
            status_code=429,
            detail={
                "code": "rate_limited",
                "message": "Too many requests. Please retry later.",
                "retry_after_seconds": retry_after,
                "bucket": bucket,
            },
            headers={"Retry-After": str(retry_after)},
        )
