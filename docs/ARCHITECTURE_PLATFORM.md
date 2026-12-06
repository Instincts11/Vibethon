# FinTwin Platform Architecture (Hackathon → Production Path)

## Principle

Extend the existing modular monolith (`hub/` Next.js + `backend/` FastAPI + SQLAlchemy). Do **not** rebuild. Layer intelligence and production controls onto current twin APIs.

```text
Hub (Next.js)  →  /api/v1  →  Services (finance | intelligence | simulations | writes)
                              ↓
                         SQLAlchemy models → SQLite/Postgres
```

## Already present (preserve)

- JWT auth + demo seed twin, overview KPIs, transactions, merchants
- Deterministic forecasts / what-if scenarios
- Rule-based AI copilot (tools over authorized data)
- CSV import (statement + twin pack)
- Seeded anomalies / recurring / household

## Incremental delivery map

| Phase | Priority in this iteration | Status target |
|-------|----------------------------|---------------|
| 1 Financial intelligence | Forecast explanations, MAD/z-score anomalies, subscription intel, risk scores, persist scenarios | Implement |
| 2 Backend engineering | In-memory rate limits, idempotency keys, audit log, security headers, standardized errors | Implement |
| 3 Security | Owner-scoped queries, brute-force-ish auth limits, no secrets in logs | Implement |
| 4 Observability | Request IDs, structured logs, `/health` + `/ready`, basic latency counters | Implement |
| 5 AI engineering | Prompt-injection guardrails, structured tool payloads, never invent figures | Implement |
| 6 Testing | Auth, rate limit, idempotency, anomaly math, formulas | Implement |

Deferred (documented, not fake-wired): Redis rate-limit cluster, Isolation Forest online training, OpenTelemetry exporters, Clerk JWKS verify, Celery/RQ workers, full RBAC matrix.

## Data ownership

Every financial read/write is scoped by `user_id` from `get_current_user`. Household share remains soft labels until share enforcement ships.

## AI safety

LLM (when enabled) may only call typed tools. Tools run deterministic Python. Balances are never mutated by model output.