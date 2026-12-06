# ADR 0001 — Platform hardening without a rewrite

## Context

FinTwin already exposes twin-backed APIs suitable for a hackathon demo. Production FinTech expectations add rate limits, idempotency, auditability, and stronger anomaly/subscription intelligence.

## Decision

1. Keep the FastAPI modular monolith.
2. Add **in-process** rate limiting and idempotency stores (SQLite-friendly) with interfaces that can later swap to Redis.
3. Persist **audit events** and **scenario results** in SQLAlchemy tables created via `metadata.create_all` (Alembic optional follow-up).
4. Extend anomaly detection with **robust z-score / MAD** over user debit history; keep Isolation Forest as a documented next step (needs denser online data).
5. Copilot remains tool-routed and deterministic unless `AI_PROVIDER` is configured; always validate structured payloads.

## Consequences

- Works offline for demos without Redis.
- Multi-instance deploys should set Redis later for shared rate/idempotency state.
- Audit table grows; add retention jobs later.