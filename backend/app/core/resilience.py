"""Circuit breakers and bounded retries for external integrations.

Only wrap calls that are safe to repeat (reads, LLM completions). Never wrap a
non-idempotent financial write in ``retry_call`` without an idempotency key.
"""

from __future__ import annotations

import random
import threading
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from typing import TypeVar

from app.core import metrics

T = TypeVar("T")


class CircuitOpenError(RuntimeError):
    """Raised when a breaker is open and the call is short-circuited."""

    def __init__(self, name: str, retry_in: float) -> None:
        super().__init__(f"Circuit '{name}' is open; retry in {retry_in:.1f}s")
        self.name = name
        self.retry_in = retry_in


@dataclass
class CircuitBreaker:
    """Classic closed → open → half-open breaker.

    * closed: calls flow; consecutive failures are counted.
    * open: calls fail fast for ``recovery_seconds``.
    * half-open: one trial call; success closes, failure re-opens.
    """

    name: str
    failure_threshold: int = 3
    recovery_seconds: float = 30.0
    state: str = "closed"
    failures: int = 0
    opened_at: float = 0.0
    total_calls: int = 0
    total_failures: int = 0
    total_short_circuits: int = 0
    _lock: threading.Lock = field(default_factory=threading.Lock, repr=False)

    def _now(self) -> float:
        return time.monotonic()

    def allow(self) -> None:
        with self._lock:
            if self.state == "open":
                elapsed = self._now() - self.opened_at
                if elapsed >= self.recovery_seconds:
                    self.state = "half_open"
                else:
                    self.total_short_circuits += 1
                    metrics.inc("fintwin_circuit_short_circuits_total", {"breaker": self.name})
                    raise CircuitOpenError(self.name, self.recovery_seconds - elapsed)

    def record_success(self) -> None:
        with self._lock:
            self.total_calls += 1
            self.failures = 0
            self.state = "closed"

    def record_failure(self) -> None:
        with self._lock:
            self.total_calls += 1
            self.total_failures += 1
            self.failures += 1
            if self.state == "half_open" or self.failures >= self.failure_threshold:
                if self.state != "open":
                    metrics.inc("fintwin_circuit_opened_total", {"breaker": self.name})
                self.state = "open"
                self.opened_at = self._now()

    def call(self, fn: Callable[[], T]) -> T:
        self.allow()
        try:
            result = fn()
        except Exception:
            self.record_failure()
            raise
        self.record_success()
        return result

    def snapshot(self) -> dict:
        with self._lock:
            retry_in = 0.0
            if self.state == "open":
                retry_in = max(0.0, self.recovery_seconds - (self._now() - self.opened_at))
            return {
                "name": self.name,
                "state": self.state,
                "consecutive_failures": self.failures,
                "failure_threshold": self.failure_threshold,
                "recovery_seconds": self.recovery_seconds,
                "retry_in_seconds": round(retry_in, 1),
                "total_calls": self.total_calls,
                "total_failures": self.total_failures,
                "total_short_circuits": self.total_short_circuits,
            }


_breakers: dict[str, CircuitBreaker] = {}
_registry_lock = threading.Lock()


def get_breaker(name: str, *, failure_threshold: int = 3, recovery_seconds: float = 30.0) -> CircuitBreaker:
    with _registry_lock:
        breaker = _breakers.get(name)
        if breaker is None:
            breaker = CircuitBreaker(
                name, failure_threshold=failure_threshold, recovery_seconds=recovery_seconds
            )
            _breakers[name] = breaker
        return breaker


def breaker_snapshots() -> list[dict]:
    with _registry_lock:
        return [breaker.snapshot() for breaker in _breakers.values()]


def backoff_delay(attempt: int, *, base: float = 0.25, cap: float = 4.0) -> float:
    """Full-jitter exponential backoff: uniform(0, min(cap, base * 2**attempt))."""
    return random.uniform(0, min(cap, base * (2**attempt)))  # noqa: S311 - jitter, not crypto


def retry_call(
    fn: Callable[[], T],
    *,
    attempts: int = 3,
    retry_on: tuple[type[BaseException], ...] = (Exception,),
    base_delay: float = 0.25,
    max_delay: float = 4.0,
    sleep: Callable[[float], None] = time.sleep,
    label: str = "call",
) -> T:
    """Run ``fn`` up to ``attempts`` times with jittered exponential backoff.

    ``CircuitOpenError`` is never retried: an open breaker means stop now.
    """
    last: BaseException | None = None
    for attempt in range(attempts):
        try:
            return fn()
        except CircuitOpenError:
            raise
        except retry_on as exc:  # type: ignore[misc]
            last = exc
            metrics.inc("fintwin_retries_total", {"operation": label})
            if attempt == attempts - 1:
                break
            sleep(backoff_delay(attempt, base=base_delay, cap=max_delay))
    assert last is not None
    raise last
