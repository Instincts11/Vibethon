"""Brute-force protection for sign-in.

Counts failed attempts per (email) and per (client IP) in a sliding window.
After ``LOGIN_MAX_FAILURES`` failures the identity is locked for
``LOGIN_LOCKOUT_SECONDS`` and gets HTTP 429 with ``Retry-After`` — the same
answer whether or not the account exists, so it can't be used to probe emails.
"""

from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException

from app.core import metrics
from app.core.config import get_settings

_failures: dict[str, deque[float]] = defaultdict(deque)
_locked_until: dict[str, float] = {}
_lock = Lock()


def _keys(email: str, ip: str | None) -> list[str]:
    keys = [f"email:{email.strip().lower()}"]
    if ip:
        keys.append(f"ip:{ip}")
    return keys


def check_allowed(email: str, ip: str | None) -> None:
    now = time.monotonic()
    with _lock:
        for key in _keys(email, ip):
            until = _locked_until.get(key, 0.0)
            if until > now:
                retry = int(until - now) + 1
                raise HTTPException(
                    status_code=429,
                    detail={
                        "code": "login_locked",
                        "message": "Too many failed sign-in attempts. Try again later.",
                        "retry_after_seconds": retry,
                    },
                    headers={"Retry-After": str(retry)},
                )


def record_failure(email: str, ip: str | None) -> None:
    settings = get_settings()
    now = time.monotonic()
    window = settings.login_lockout_seconds
    metrics.inc("fintwin_login_failures_total")
    with _lock:
        for key in _keys(email, ip):
            bucket = _failures[key]
            while bucket and bucket[0] < now - window:
                bucket.popleft()
            bucket.append(now)
            # IPs get a little more room: several people can share one NAT address.
            threshold = settings.login_max_failures * (3 if key.startswith("ip:") else 1)
            if len(bucket) >= threshold:
                _locked_until[key] = now + settings.login_lockout_seconds
                bucket.clear()
                metrics.inc("fintwin_login_lockouts_total")


def record_success(email: str, ip: str | None) -> None:
    with _lock:
        key = f"email:{email.strip().lower()}"
        _failures.pop(key, None)
        _locked_until.pop(key, None)


def reset() -> None:
    with _lock:
        _failures.clear()
        _locked_until.clear()
