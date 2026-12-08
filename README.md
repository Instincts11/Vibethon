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

Open http://localhost:3000 and click **Watch Demo** (or **Try the demo** on the sign-in page). No sign-up is needed. Each click creates a private twin, already filled with six months of realistic data, so visitors can explore and edit without affecting each other. To start from an empty twin, register your own account and import a statement (see below).

### Turn on the AI copilot

Without a key, the copilot still answers, using figures computed from your ledger. To have answers written by a model, set a provider and its key in `backend/.env`:

```bash
AI_PROVIDER=anthropic          # or openai | groq | gemini
ANTHROPIC_API_KEY=sk-ant-...   # the key variable that matches the provider
```

The model only rewords figures that were already calculated. Every number it writes is checked against the ledger before it is shown, and anything that doesn't match falls back to the computed answer.

## Deploy (Google Cloud Run)

```bash
AI_PROVIDER=anthropic AI_API_KEY=sk-ant-... PROJECT_ID=my-project ./deploy/cloudrun.sh
```

This deploys the API and web app, stores the AI key in Secret Manager, and prints the public URL. Leave out `AI_PROVIDER` and `AI_API_KEY` to deploy with the AI off. Details: [`docs/deployment.md`](docs/deployment.md).

## Deploy on Render

[`render.yaml`](render.yaml) creates both services. In the Render dashboard choose **New → Blueprint**, pick this repo, and fill in the three values it asks for:

| Variable | Service | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | fintwin-api | Your AI key (leave empty for computed answers only) |
| `CORS_ORIGINS` | fintwin-api | `https://fintwin-web.onrender.com` (the web app's URL, no trailing slash) |
| `NEXT_PUBLIC_API_URL` | fintwin-web | `https://fintwin-api.onrender.com/api/v1` (the API's URL + `/api/v1`) |

If Render gives a service a different URL than its name (it adds a suffix when the name is taken), update these two URL values to the real ones. After changing `NEXT_PUBLIC_API_URL`, redeploy the web app with **Manual Deploy → Clear build cache & deploy**. On the free plan, services sleep after about 15 minutes idle and take up to a minute to wake, and the demo database resets whenever the API restarts.

## Sample data

See [`docs/sample-data/README.md`](docs/sample-data/README.md):

1. `fintwin-goals-assets-budgets.csv` — goals, assets, liabilities, budgets  
2. `fintwin-full-demo-statement.csv` — Jun–Dec ledger for KPIs / merchants / anomalies  

Finances → **Import Statement** → upload → Commit.

## Platform docs

- [`docs/FEATURES_GUIDE.md`](docs/FEATURES_GUIDE.md) — **how to use every intelligence & platform feature (UI + API)**
- [`docs/ARCHITECTURE_PLATFORM.md`](docs/ARCHITECTURE_PLATFORM.md) — production path
- [`docs/adr/0001-platform-hardening.md`](docs/adr/0001-platform-hardening.md) — hardening ADR
- [`docs/adr/0002-resilience-jobs-ai-guardrails.md`](docs/adr/0002-resilience-jobs-ai-guardrails.md) — breakers, jobs, locking, LLM guardrails
- [`docs/WORKFLOW.md`](docs/WORKFLOW.md) — page workflows
- OpenAPI (interactive, every schema): http://127.0.0.1:8081/docs

## Where the features live in the hub

| Page → tab | Feature |
|---|---|
| Intelligence → Anomalies | Detection lab (ensemble / MAD / z-score / Isolation Forest, background scans, review queue) and risk scores with signal breakdown |
| Intelligence → Recurring | Subscription intelligence: upcoming charges, price rises, forgotten and stopped subscriptions |
| Simulations → Compare Scenarios | Up to 4 what-ifs on one chart plus a comparison table |
| Simulations → What-If Lab | New scenarios: income −20%, income +10%, expenses +15% |
| FinTwin chat | Answer badge: AI-worded and verified, computed, or safety-filtered |
| Settings → Platform health | Admin-only metrics, circuit breakers, job queue and dead-letter requeue |

## Intelligence & platform APIs (v0.3.0)

| Endpoint | Purpose |
|----------|---------|
| `GET /api/v1/forecasts` | Runway + explainable projections + shortage alerts |
| `POST /api/v1/scenarios` | What-if engine (persists history) |
| `POST /api/v1/scenarios/compare` | Compare 1–4 scenarios on one baseline (not persisted) |
| `GET /api/v1/scenarios/history?page=&page_size=` | Saved scenario results, newest first, paginated (`page_size` ≤ 100) |
| `GET /api/v1/transactions` | Paginated ledger: `q`, `type`, `category`, `min_amount`, `max_amount`, `sort`, `page`, `page_size` |
| `POST /api/v1/anomalies/detect?method=` | `ensemble` \| `mad` \| `zscore` \| `isolation_forest` scan with votes and reasons |
| `GET /api/v1/anomalies?status=` | Review queue (`open` / `confirmed` / `dismissed`) |
| `POST /api/v1/anomalies/{id}/review` | Confirm / dismiss / reopen |
| `GET /api/v1/subscriptions/intelligence` | Recurring, upcoming, price rises, forgotten, stopped, 30-day forecast |
| `GET /api/v1/risk/transactions?limit=&min_band=` | Explainable 0–100 risk scores (not confirmed fraud) |
| `POST /api/v1/jobs` · `GET /api/v1/jobs[/{id}]` | Background jobs (202 Accepted, retries, dead-letter) |
| `GET /api/v1/admin/platform/health` | Admin only (404 otherwise) |
| `POST /api/v1/admin/jobs/{id}/requeue` | Admin only; requeue a dead-letter job |
| `POST /api/v1/imports/commit` | Idempotent with the `Idempotency-Key` header |
| `GET /metrics` | Prometheus metrics (Bearer `METRICS_TOKEN` if set) |
| `GET /ready` | DB + job-worker readiness |

Errors always use `{"error": {"code", "message", "request_id"}}`: 409 `conflict` (stale edit), 413 `payload_too_large`, 429 rate limit / `login_locked` with `Retry-After`.

## Environment

All variables are listed with comments in [`backend/.env.example`](backend/.env.example). The main groups:

- **Auth / admin:** `AUTH_MODE`, `SECRET_KEY`, `ADMIN_EMAILS`
- **AI narration (optional):** `AI_PROVIDER` (`none|openai|groq|gemini|anthropic`), the matching `*_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_SECONDS`, `AI_MAX_OUTPUT_TOKENS`, `AI_INPUT_COST_PER_1K`, `AI_OUTPUT_COST_PER_1K`
- **Hardening:** `RATE_LIMIT_*`, `REDIS_URL` (shared limits; `pip install redis`), `MAX_REQUEST_BYTES`, `LOGIN_MAX_FAILURES`, `LOGIN_LOCKOUT_SECONDS`
- **Jobs:** `JOB_WORKERS` (0 disables), `JOB_MAX_ATTEMPTS`
- **Observability:** `LOG_FORMAT` (`json|text`), `LOG_LEVEL`, `METRICS_TOKEN`

## Database migrations

Dev SQLite databases are upgraded automatically on startup (`ensure_schema`). For Postgres or any managed DB:

```bash
cd backend
alembic upgrade head   # applies 0001_platform_engineering (background_jobs, account version, indexes)
```

## Tests

```bash
# Backend: 66 tests with a coverage report (pytest-cov is in requirements-dev.txt)
cd backend
pip install -r requirements-dev.txt
pytest -q   # rate limits, lockout, idempotency, optimistic locking, audit immutability,
            # breakers/retry, LLM guardrails, detectors, IDOR, risk, subscriptions,
            # compare, jobs/dead-letter, metrics, production guards

# Hub: Node's built-in test runner, no extra dependencies
cd hub
npm test               # pagination, money formatting, chat tour
npm run test:coverage  # same, with line coverage
npm run typecheck && npm run lint
```

## Deploy (Google Cloud Run)

`PROJECT_ID=my-project ./deploy/cloudrun.sh` builds both images and deploys two Cloud Run services (API and web), stores `SECRET_KEY` in Secret Manager, and locks CORS to the web URL. See [`docs/deployment.md`](docs/deployment.md).

## Accessibility

- Every page has a `main` landmark, labelled controls and visible focus rings.
- Text colours are tuned to WCAG AA (4.5:1) in both light and dark themes; colours that come from data (category chips) go through `lib/ink.ts`, which darkens or lightens them for the active theme.

## Security notes

- Financial rows are scoped by authenticated `user_id`.
- Copilot blocks prompt-injection style prompts and only answers via deterministic tools.
- Passwords, tokens, and OTPs are never written to audit metadata.
- With `APP_ENV=production` the API refuses to start with the default or a short `SECRET_KEY`, ignores the `X-Demo-User` header, and blocks demo-data resets.
- Secrets live in `.env` (git-ignored) locally and in Secret Manager on Cloud Run; settings errors never echo their values.
