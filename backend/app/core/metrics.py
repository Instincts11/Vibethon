"""Dependency-free, Prometheus-compatible metrics registry.

Exposes counters, gauges and fixed-bucket histograms and renders them in the
Prometheus text exposition format at ``GET /metrics``. Process-local: with
several workers, scrape each one (or swap this module for prometheus_client).
"""

from __future__ import annotations

import threading
from collections import defaultdict

_LATENCY_BUCKETS = (0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0)

_lock = threading.Lock()
_counters: dict[str, dict[tuple, float]] = defaultdict(lambda: defaultdict(float))
_gauges: dict[str, dict[tuple, float]] = defaultdict(dict)
_hist: dict[str, dict[tuple, dict]] = defaultdict(dict)
_help: dict[str, tuple[str, str]] = {}

_HELP = {
    "fintwin_http_requests_total": ("counter", "HTTP requests by method, route and status."),
    "fintwin_http_request_duration_seconds": ("histogram", "HTTP request latency in seconds."),
    "fintwin_db_query_duration_seconds": ("histogram", "Database statement latency in seconds."),
    "fintwin_rate_limited_total": ("counter", "Requests rejected with HTTP 429 by bucket."),
    "fintwin_login_failures_total": ("counter", "Failed sign-in attempts."),
    "fintwin_login_lockouts_total": ("counter", "Sign-in lockouts triggered by brute-force protection."),
    "fintwin_jobs_total": ("counter", "Background jobs by type and final status."),
    "fintwin_job_duration_seconds": ("histogram", "Background job run time in seconds."),
    "fintwin_jobs_in_queue": ("gauge", "Background jobs waiting to run."),
    "fintwin_retries_total": ("counter", "Retry attempts by operation."),
    "fintwin_circuit_opened_total": ("counter", "Times a circuit breaker opened."),
    "fintwin_circuit_short_circuits_total": ("counter", "Calls rejected by an open circuit breaker."),
    "fintwin_llm_requests_total": ("counter", "LLM calls by provider and outcome."),
    "fintwin_llm_tokens_total": ("counter", "LLM tokens by provider and direction."),
    "fintwin_llm_cost_usd_total": ("counter", "Estimated LLM spend in USD."),
    "fintwin_llm_validation_failures_total": ("counter", "LLM outputs rejected by schema or number checks."),
    "fintwin_anomaly_scans_total": ("counter", "Anomaly scans by method."),
    "fintwin_optimistic_lock_conflicts_total": ("counter", "Concurrent balance updates rejected (409)."),
}


def _key(labels: dict[str, str] | None) -> tuple:
    return tuple(sorted((labels or {}).items()))


def inc(name: str, labels: dict[str, str] | None = None, value: float = 1.0) -> None:
    with _lock:
        _counters[name][_key(labels)] += value


def set_gauge(name: str, value: float, labels: dict[str, str] | None = None) -> None:
    with _lock:
        _gauges[name][_key(labels)] = value


def observe(name: str, value: float, labels: dict[str, str] | None = None) -> None:
    key = _key(labels)
    with _lock:
        series = _hist[name].get(key)
        if series is None:
            series = {"buckets": [0] * len(_LATENCY_BUCKETS), "sum": 0.0, "count": 0}
            _hist[name][key] = series
        for index, bound in enumerate(_LATENCY_BUCKETS):
            if value <= bound:
                series["buckets"][index] += 1
        series["sum"] += value
        series["count"] += 1


def _fmt_labels(key: tuple, extra: dict[str, str] | None = None) -> str:
    pairs = list(key) + list((extra or {}).items())
    if not pairs:
        return ""
    body = ",".join(
        f'{k}="{str(v).replace(chr(92), chr(92) * 2).replace(chr(34), chr(92) + chr(34))}"' for k, v in pairs
    )
    return "{" + body + "}"


def render_prometheus() -> str:
    lines: list[str] = []
    with _lock:
        names = sorted(set(_counters) | set(_gauges) | set(_hist))
        for name in names:
            kind, text = _HELP.get(name, ("untyped", name))
            lines.append(f"# HELP {name} {text}")
            lines.append(f"# TYPE {name} {kind}")
            for key, value in _counters.get(name, {}).items():
                lines.append(f"{name}{_fmt_labels(key)} {value}")
            for key, value in _gauges.get(name, {}).items():
                lines.append(f"{name}{_fmt_labels(key)} {value}")
            for key, series in _hist.get(name, {}).items():
                for bound, count in zip(_LATENCY_BUCKETS, series["buckets"], strict=True):
                    lines.append(f"{name}_bucket{_fmt_labels(key, {'le': str(bound)})} {count}")
                lines.append(f"{name}_bucket{_fmt_labels(key, {'le': '+Inf'})} {series['count']}")
                lines.append(f"{name}_sum{_fmt_labels(key)} {round(series['sum'], 6)}")
                lines.append(f"{name}_count{_fmt_labels(key)} {series['count']}")
    return "\n".join(lines) + "\n"


def summary() -> dict:
    """Compact JSON view for the admin Platform health card."""
    with _lock:
        requests = _counters.get("fintwin_http_requests_total", {})
        total = sum(requests.values())
        errors = sum(v for k, v in requests.items() if dict(k).get("status", "200").startswith("5"))
        latency = _hist.get("fintwin_http_request_duration_seconds", {})
        count = sum(s["count"] for s in latency.values())
        total_sum = sum(s["sum"] for s in latency.values())
        p95 = None
        if count:
            merged = [0] * len(_LATENCY_BUCKETS)
            for series in latency.values():
                merged = [a + b for a, b in zip(merged, series["buckets"], strict=True)]
            target = 0.95 * count
            for bound, cumulative in zip(_LATENCY_BUCKETS, merged, strict=True):
                if cumulative >= target:
                    p95 = bound
                    break
        db = _hist.get("fintwin_db_query_duration_seconds", {})
        db_count = sum(s["count"] for s in db.values())
        db_sum = sum(s["sum"] for s in db.values())

        def total_of(name: str) -> float:
            return sum(_counters.get(name, {}).values())

        return {
            "http": {
                "requests": int(total),
                "server_errors": int(errors),
                "avg_latency_ms": round(total_sum / count * 1000, 2) if count else 0.0,
                "p95_latency_ms_bucket": round(p95 * 1000, 1) if p95 is not None else None,
            },
            "database": {
                "queries": int(db_count),
                "avg_query_ms": round(db_sum / db_count * 1000, 3) if db_count else 0.0,
            },
            "rate_limited": int(total_of("fintwin_rate_limited_total")),
            "login_failures": int(total_of("fintwin_login_failures_total")),
            "login_lockouts": int(total_of("fintwin_login_lockouts_total")),
            "llm": {
                "requests": int(total_of("fintwin_llm_requests_total")),
                "tokens": int(total_of("fintwin_llm_tokens_total")),
                "cost_usd": round(total_of("fintwin_llm_cost_usd_total"), 6),
                "validation_failures": int(total_of("fintwin_llm_validation_failures_total")),
            },
            "optimistic_lock_conflicts": int(total_of("fintwin_optimistic_lock_conflicts_total")),
        }


def reset() -> None:
    """Test helper."""
    with _lock:
        _counters.clear()
        _gauges.clear()
        _hist.clear()
