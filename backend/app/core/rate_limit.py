"""Sliding-window rate limiting with per-bucket limits.

Backends:
* memory (default) — process-local, fine for a single instance.
* redis — shared across instances when ``REDIS_URL`` is set and the ``redis``
  package is installed. Uses a sorted set per key (ZADD / ZREMRANGEBYSCORE /
  ZCARD in one pipeline). Falls back to memory if Redis is unreachable so an
  outage degrades to per-instance limits rather than blocking all traffic.
"""

from __future__ import annotations

import logging
import time
import uuid
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request

from app.core import metrics
from app.core.config import get_settings

logger = logging.getLogger("fintwin.rate_limit")


class RateLimiter:
    backend = "memory"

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

    def reset(self) -> None:
        with self._lock:
            self._events.clear()


class RedisRateLimiter:
    backend = "redis"

    def __init__(self, client, fallback: RateLimiter) -> None:  # noqa: ANN001 — optional dependency
        self._client = client
        self._fallback = fallback

    def hit(self, key: str, limit: int, window_seconds: int) -> tuple[bool, int]:
        now = time.time()
        redis_key = f"fintwin:rl:{key}"
        try:
            pipe = self._client.pipeline()
            pipe.zremrangebyscore(redis_key, 0, now - window_seconds)
            pipe.zcard(redis_key)
            pipe.zrange(redis_key, 0, 0, withscores=True)
            _, count, oldest = pipe.execute()
            if count >= limit:
                first = oldest[0][1] if oldest else now
                return False, max(int(window_seconds - (now - first)) + 1, 1)
            pipe = self._client.pipeline()
            pipe.zadd(redis_key, {f"{now}:{uuid.uuid4().hex}": now})
            pipe.expire(redis_key, window_seconds + 1)
            pipe.execute()
            return True, 0
        except Exception:  # noqa: BLE001 — degrade to local limits on Redis failure
            logger.warning("rate_limit_redis_unavailable", extra={"fallback": "memory"})
            return self._fallback.hit(key, limit, window_seconds)

    def reset(self) -> None:
        self._fallback.reset()


def _build_limiter() -> RateLimiter | RedisRateLimiter:
    memory = RateLimiter()
    url = get_settings().redis_url
    if not url:
        return memory
    try:
        import redis  # type: ignore[import-not-found]

        client = redis.Redis.from_url(url, socket_timeout=0.25, socket_connect_timeout=0.25)
        client.ping()
        return RedisRateLimiter(client, memory)
    except Exception:  # noqa: BLE001
        logger.warning("rate_limit_redis_disabled", extra={"reason": "redis package missing or unreachable"})
        return memory


limiter = _build_limiter()


def classify_path(path: str) -> str:
    if "/auth/" in path:
        return "auth"
    if "/voice/" in path:
        return "voice"
    if any(token in path for token in ("/imports", "/transactions", "/accounts", "/goals", "/scenarios")):
        return "financial_write"
    if "/intelligence/" in path or "/reports/" in path:
        return "ai"
    return "general"


def _token_identity(request: Request) -> str | None:
    """Key signed-in traffic by account, not IP.

    Many users can share one IP (offices, mobile carriers), and every voice turn
    reaches the API from the voice agent's server, so per-IP buckets would make
    users throttle each other. Only a valid signature counts: a forged token
    falls back to the caller's IP.
    """
    header = request.headers.get("authorization") or ""
    if not header.lower().startswith("bearer "):
        return None
    from app.core.security import TokenError, decode_access_token

    try:
        return f"user:{decode_access_token(header.split(' ', 1)[1].strip())}"
    except TokenError:
        return None


def enforce_rate_limit(request: Request, user_id: str | None = None) -> None:
    settings = get_settings()
    bucket = classify_path(request.url.path)
    limits = {
        "auth": (settings.rate_limit_auth, settings.rate_limit_window_seconds),
        "financial_write": (settings.rate_limit_financial, settings.rate_limit_window_seconds),
        "ai": (settings.rate_limit_ai, settings.rate_limit_window_seconds),
        "general": (settings.rate_limit_general, settings.rate_limit_window_seconds),
        "voice": (settings.rate_limit_voice, settings.rate_limit_window_seconds),
    }
    limit, window = limits[bucket]
    identity = user_id or _token_identity(request) or (request.client.host if request.client else "anonymous")
    key = f"{bucket}:{identity}:{request.url.path}"
    ok, retry_after = limiter.hit(key, limit, window)
    if not ok:
        metrics.inc("fintwin_rate_limited_total", {"bucket": bucket})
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
