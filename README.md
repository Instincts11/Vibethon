# FinTwin AI (Vibethon)

Digital twin finance platform: Next.js hub + FastAPI twin APIs with deterministic forecasts, what-if simulations, anomaly/subscription intelligence, CSV import, and an AI copilot that never invents balances.

## Stack

- **Hub:** Next.js (`hub/`) — Overview, Finances, Intelligence, Simulations, Household
- **API:** FastAPI (`backend/`) — `/api/v1/*`
- **DB:** SQLAlchemy + SQLite (Postgres-ready via `DATABASE_URL`)

## Quick start

```bash
# Backend
cd backend
python -m venv .venv
.venv\Scripts\activate   # Windows
pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8081

# Hub
cd hub
npm install
npm run dev
```

Open http://localhost:3000 — register/sign in (demo twin for `amalvr090@gmail.com`).

## Sample data

See [`docs/sample-data/README.md`](docs/sample-data/README.md):

1. `fintwin-goals-assets-budgets.csv` — goals, assets, liabilities, budgets  
2. `fintwin-full-demo-statement.csv` — Jun–Dec ledger for KPIs / merchants / anomalies  

Finances → **Import Statement** → upload → Commit.

## Platform docs

- [`docs/ARCHITECTURE_PLATFORM.md`](docs/ARCHITECTURE_PLATFORM.md) — production path  
- [`docs/adr/0001-platform-hardening.md`](docs/adr/0001-platform-hardening.md) — hardening ADR  
- [`docs/WORKFLOW.md`](docs/WORKFLOW.md) — page workflows  
- OpenAPI: http://127.0.0.1:8081/docs  

## New intelligence & hardening APIs

| Endpoint | Purpose |
|----------|---------|
| `GET /api/v1/forecasts` | Runway + explainable projections + shortage alerts |
| `POST /api/v1/scenarios` | What-if engine (persists history) |
| `GET /api/v1/scenarios/history` | Saved scenario results |
| `POST /api/v1/anomalies/detect` | MAD / robust z-score scan |
| `POST /api/v1/anomalies/{id}/review` | Confirm / dismiss |
| `GET /api/v1/subscriptions/intelligence` | Recurring, price rises, forgotten candidates |
| `GET /api/v1/risk/transactions` | Explainable risk scores (not confirmed fraud) |
| `POST /api/v1/imports/commit` | Idempotent with `Idempotency-Key` header |

Also: request IDs, security headers, rate limits (429), audit events, standardized error JSON, `/ready` DB check.

## Environment

See `backend/.env.example` for `RATE_LIMIT_*`, `REDIS_URL` (reserved), AI provider keys, and auth mode.

## Tests

```bash
cd backend
pytest -q
```

## Security notes

- Financial rows are scoped by authenticated `user_id`.
- Copilot blocks prompt-injection style prompts and only answers via deterministic tools.
- Passwords, tokens, and OTPs are never written to audit metadata.
