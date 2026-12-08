# ADR 0002: Resilience, background jobs, consistency and LLM guardrails

- **Status:** Accepted
- **Date:** 2026-12-08
- **Supersedes:** the "Isolation Forest is a next step" and "Redis later" notes in ADR 0001

## Context

ADR 0001 hardened the modular monolith. This ADR covers the next set of problems:

- Calls to external LLM providers can hang or fail repeatedly.
- Long scans block request threads.
- Two tabs editing the same account can silently overwrite each other.
- Audit rows could be modified.
- We had no machine-readable view of how the system is behaving.

We wanted fixes that still run on a laptop with SQLite and no extra infrastructure, while scaling to Postgres + Redis without code changes.

## Decisions

1. **Circuit breaker + jittered retry** (`app/core/resilience.py`).
   - Each named breaker opens after N consecutive failures and half-opens after a cool-down.
   - `retry_call` uses full-jitter exponential backoff and never retries when the breaker is open.
   - Breaker state is visible to admins.
2. **DB-backed job queue** (`app/services/jobs.py`, table `background_jobs`) instead of Celery or RQ.
   - A worker claims a job with a conditional `UPDATE … WHERE status='queued'`, so two workers can't claim the same job.
   - Failures retry with backoff up to `JOB_MAX_ATTEMPTS`, then move to `dead_letter`, where an admin can requeue them.
   - Workers run in-process (`JOB_WORKERS`). Moving them to a separate process later only needs a new entry point.
3. **Optimistic locking** on `financial_accounts.version` (SQLAlchemy `version_id_col`).
   - A stale write raises `StaleDataError`, which becomes **409 conflict**.
   - We chose this over row locks because SQLite has none and conflicts are rare.
4. **Append-only audit.** ORM `before_update` / `before_delete` listeners on `AuditEvent` raise `AuditImmutableError`, which becomes 409.
   - Audit metadata never stores passwords, tokens or full emails; for logins only the email domain is kept.
5. **Login brute-force guard** (`app/core/login_guard.py`): an account is locked after `LOGIN_MAX_FAILURES` failures, and an IP after three times that.
6. **Redis-optional rate limiting.**
   - When `REDIS_URL` is set and reachable, a sorted-set sliding window is used, so all instances share the limit.
   - Otherwise it uses the in-memory limiter.
7. **Observability without new dependencies.**
   - Structured JSON logs redact secrets and carry the request id.
   - A built-in Prometheus exporter at `/metrics` covers request latency, DB query time, rate limits, lockouts, LLM tokens and cost, and lock conflicts.
8. **Anomaly ensemble.** MAD, robust z-score and Isolation Forest vote on each transaction.
   - Isolation Forest falls back to a pure-NumPy implementation when scikit-learn can't load; some Windows Application Control policies block its DLLs.
   - Every flag carries the votes and a human-readable reason.
9. **LLM as narrator, never calculator** (`app/services/copilot_ai.py`). Every number is computed deterministically first. The model may only rewrite those facts, and its output is accepted only if:
   - it parses into the `Narration` Pydantic schema; and
   - every number in it appears in the facts (`numbers_grounded`).

   User text is fenced off as untrusted data, and calls go through a breaker and timeout. Any failure falls back to the deterministic answer, and the UI shows which path was used.

## Consequences

- The default setup still needs no Redis, broker or model API key.
- In-process job workers stop when the API process restarts. Jobs are stored in the DB, and on startup any job left `running` is put back on the queue (`recover_interrupted`). That assumes one API process; with several, recovery needs a heartbeat or lease column first.
- In-memory metrics reset on restart and are per process. Prometheus should scrape every instance.
- Grounding is strict, so an LLM answer is sometimes rejected even though it was right. Users then get the plain answer, which is the intended trade-off.
- Schema changes ship as the additive Alembic migration `0001_platform_engineering`. `ensure_schema()` also patches existing SQLite dev databases in place.
