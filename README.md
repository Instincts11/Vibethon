<div align="center">

<img src="hub/app/icon.svg" alt="FinTwin AI" width="96" height="96" />

# FinTwin AI

### Your AI financial twin: an AI that can't make up your numbers.

Understand your money, forecast your runway, and test life decisions before you make them. Ask in plain language; every figure the AI says is checked against your own ledger first.

<br />

![Built for](https://img.shields.io/badge/Built%20for-Vibethon-7c3aed?style=flat&labelColor=555)
![Tests](https://img.shields.io/badge/tests-83%20passing-22c55e?style=flat&labelColor=555)
![Accessibility](https://img.shields.io/badge/contrast-WCAG%20AA-0ea5e9?style=flat&labelColor=555)
![Invented numbers](https://img.shields.io/badge/invented%20numbers-0-c026d3?style=flat&labelColor=555)

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat&logo=nextdotjs&logoColor=white&labelColor=555)
![React](https://img.shields.io/badge/React-19-149eca?style=flat&logo=react&logoColor=white&labelColor=555)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat&logo=typescript&logoColor=white&labelColor=555)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06b6d4?style=flat&logo=tailwindcss&logoColor=white&labelColor=555)
![Three.js](https://img.shields.io/badge/Three.js-r187-000000?style=flat&logo=threedotjs&logoColor=white&labelColor=555)
![TanStack Query](https://img.shields.io/badge/TanStack%20Query-5-ff4154?style=flat&logo=reactquery&logoColor=white&labelColor=555)

![Python](https://img.shields.io/badge/Python-3.12-3776ab?style=flat&logo=python&logoColor=white&labelColor=555)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165%2B-009688?style=flat&logo=fastapi&logoColor=white&labelColor=555)
![Pydantic](https://img.shields.io/badge/Pydantic-2-e92063?style=flat&logo=pydantic&logoColor=white&labelColor=555)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2-d71f00?style=flat&logo=sqlalchemy&logoColor=white&labelColor=555)
![NumPy](https://img.shields.io/badge/NumPy-2-013243?style=flat&logo=numpy&logoColor=white&labelColor=555)
![SQLite](https://img.shields.io/badge/SQLite-Postgres%20ready-003b57?style=flat&logo=sqlite&logoColor=white&labelColor=555)

![LLM](https://img.shields.io/badge/LLM-Claude%20%7C%20OpenAI%20%7C%20Groq%20%7C%20Gemini-d97757?style=flat&logo=anthropic&logoColor=white&labelColor=555)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed?style=flat&logo=docker&logoColor=white&labelColor=555)
![Cloud Run](https://img.shields.io/badge/Google%20Cloud%20Run-deploy-4285f4?style=flat&logo=googlecloud&logoColor=white&labelColor=555)
![Render](https://img.shields.io/badge/Render-blueprint-46e3b7?style=flat&logo=render&logoColor=white&labelColor=555)

<br />

[**Try it in 60 seconds**](#-judge-it-in-60-seconds) · [**How the AI stays honest**](#-why-fintwin-is-different-an-ai-that-cant-invent-numbers) · [**Architecture**](#-architecture) · [**Run it locally**](#-run-it-locally) · [**References**](#-references)

</div>

---

## 💡 The problem

Money questions are rarely "what did I spend?". They are **"what happens if…?"**

- *My salary is two months late. Will I still make rent?*
- *Can I afford a new EMI, or the laptop I want?*
- *Why did my spending jump this month, and which subscription went up?*

Budgeting apps answer only the past. General AI chatbots answer the future fluently, but they **guess numbers**, and a confident wrong balance is worse than no answer when it's your money.

## ✨ The solution: a digital twin of your finances

FinTwin builds a live model of your financial life (income, spending, merchants, bills, assets, liabilities and goals) from your own bank statements, then lets you **understand**, **forecast** and **simulate** it in plain language.

| | What you get |
|---|---|
| 📊 **Understand** | Net worth, cash flow, savings rate and a 0–100 financial health score. Spending by category and merchant. Every total is traceable to the transactions behind it. |
| 🔮 **Forecast** | Cash-flow projection, **financial runway** (months your savings cover essential spending), and shortage alerts before they happen. |
| 🧪 **Simulate** | A what-if lab with 9 life scenarios (salary delay, job loss, new EMI, rent increase, emergency expense, major purchase and more), with up to 4 compared side by side on one chart. |
| 🕵️ **Protect** | Anomaly detection with 4 detectors voting together, explainable 0–100 risk scores, and subscription intelligence that finds price rises and forgotten charges. |
| 💬 **Ask** | A copilot that answers in plain language, with **every number verified** against your ledger. |
| 👨‍👩‍👧 **Share** | Household finances: shared goals and budgets, with each member's private ledger kept private. |

---

## 🛡️ Why FinTwin is different: an AI that can't invent numbers

Most "AI finance" apps let the model do the maths. **FinTwin never does.** The numbers are computed by deterministic code from your ledger; the language model is only allowed to *reword* that answer, and then it is checked.

```mermaid
flowchart LR
    Q["Your question"] --> R["Intent routing<br/>(approved tools only)"]
    R --> C["Deterministic engine<br/>Decimal maths on your ledger"]
    C --> F["Facts + evidence"]
    F --> L["LLM rewords<br/>(no tools, no writes)"]
    L --> G{"Number guard:<br/>is every figure<br/>in the facts?"}
    G -- yes --> A1["✅ AI-worded, verified"]
    G -- no --> A2["🔒 Computed answer shown instead"]
    C -. "AI off or unavailable" .-> A3["🧮 Computed answer"]
```

The six guardrails, all in [`copilot_ai.py`](backend/app/services/copilot_ai.py):

1. **Grounding:** the model only sees the computed answer and evidence for the signed-in user.
2. **Prompt-injection fencing:** your question is passed as quoted, untrusted data, never as instructions.
3. **Structured output:** the reply must be JSON that matches a strict schema.
4. **Number guard:** every number in the reply must already exist in the facts. One new figure and the reply is discarded.
5. **Resilience:** per-provider circuit breaker, bounded retries and a timeout, all falling back to the computed answer.
6. **No power:** the model has no tools and no write access. It cannot move money or change a balance.

Each chat answer carries a badge saying which path produced it: *AI-worded and verified*, *computed*, or *safety-filtered*.

---

## 🏁 Judge it in 60 seconds

No sign-up, no setup:

1. Open the app and click **Watch Demo**. You get a private twin, pre-filled with six months of realistic data, that only you can see.
2. **Overview:** check the health score, cash-flow trend and spending by category.
3. **Ask FinTwin** (chat button, bottom right): *"Why did my spending increase?"* Note the verified badge on the answer.
4. **Simulations → What-If Lab:** run a *salary delay* and watch the runway chart change. Then **Compare Scenarios** to put up to four what-ifs on one chart.
5. **Intelligence → Anomalies:** run the *ensemble* scan. Each flag shows which detectors voted and a plain-English reason, for example *"₹12,450 is 6.1× the usual Health spend"*.
6. **Intelligence → Recurring:** see upcoming charges, price rises and subscriptions you may have forgotten.

---

## 🧠 Under the hood

### Financial engine
All money is `Decimal` with half-up rounding to 0.01. Never floats.

| Metric | Formula |
|---|---|
| Net worth | assets − liabilities |
| Net cash flow | income − expenses |
| Savings rate | (income − expenses) ÷ income × 100, omitted when income is 0 |
| Financial runway | liquid savings ÷ essential monthly expenses |
| Balance projection | B(t) = B(t−1) + income(t) − expenses(t) |

### Anomaly detection: four detectors, one vote

| Detector | How it works |
|---|---|
| **Robust z-score (MAD)** | Distance from the median in units of 1.4826 × MAD; flagged at \|z\| ≥ 3.5 [1, 2]. A few large payments can't skew it. |
| **Classic z-score** | Mean and standard deviation, as a baseline. |
| **Isolation Forest** | 150 random trees isolate outliers using amount, usual merchant spend and timing [3]. Uses scikit-learn [4] when present, otherwise a bundled pure-NumPy implementation [5]. |
| **Ensemble** (default) | Flags a transaction when at least two detectors agree, or when the MAD score alone is extreme. |

You confirm or dismiss each flag. Your reviews feed back into the risk score.

### Explainable risk scores
Each debit gets a 0–100 score built from **8 named signals**, each adding points *and* a reason: amount vs your history, amount vs that merchant, large first payment to a new merchant, velocity, duplicates within 48 hours, round amounts, open anomaly flags, and your own feedback. A score is a pointer to what to check first, **not** a fraud verdict.

### Subscription intelligence
Detects weekly, monthly and yearly recurring payments with a confidence level, then surfaces upcoming charges for the next 30 days, price increases, small charges you may have forgotten, and expected payments that stopped.

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        UI["Next.js 16 · React 19 · TypeScript<br/>Tailwind 4 · TanStack Query · Recharts · Three.js"]
    end

    subgraph API["FastAPI · Python 3.12"]
        direction TB
        AUTH["Auth · rate limits · login lockout<br/>request size limits · audit log"]
        ENGINE["Deterministic engines<br/>overview · forecasts · what-if"]
        INTEL["Intelligence<br/>anomalies · risk · subscriptions"]
        COPILOT["Copilot<br/>tool routing + guarded LLM narration"]
        JOBS["Background jobs<br/>retries · dead-letter queue"]
    end

    DB[("SQLAlchemy 2<br/>SQLite → Postgres-ready<br/>Alembic migrations")]
    LLM["LLM provider (optional)<br/>Claude · OpenAI · Groq · Gemini"]

    UI -- "REST /api/v1 (JWT)" --> AUTH
    AUTH --> ENGINE & INTEL & COPILOT & JOBS
    ENGINE & INTEL & JOBS --> DB
    COPILOT --> ENGINE
    COPILOT -. "facts only, verified reply" .-> LLM
```

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS 4, TanStack Query 5, Recharts 3, Framer Motion, Three.js (scroll-linked board animation), Lucide icons |
| **Backend** | Python 3.12, FastAPI, Pydantic 2 and pydantic-settings, SQLAlchemy 2, Alembic, Uvicorn, httpx, NumPy 2 (optional scikit-learn) |
| **AI** | Provider-agnostic narration layer: Anthropic Claude, OpenAI, Groq or Gemini, or none (fully deterministic) |
| **Data** | SQLite for the demo; any SQLAlchemy database (Postgres) via `DATABASE_URL` |
| **Ops** | Docker images for both services, Google Cloud Run script with Secret Manager, Render Blueprint, Prometheus `/metrics`, JSON logs, `/ready` health checks |
| **Quality** | pytest with coverage (67 backend tests), Node test runner (16 hub tests), ESLint, strict TypeScript |

---

## 🔒 Security & privacy by design

- **Never collects** bank passwords, UPI PINs, OTPs or CVVs. Data comes only from statements you import.
- **Every query is scoped** to the signed-in user; household members never see each other's private ledgers unless they choose to share.
- **No model-written SQL.** Intelligence tools use parameterised SQLAlchemy queries only.
- **Hardened API:** rate limits, login lockout with `Retry-After`, request size limits, idempotent imports, optimistic locking on edits, and an append-only audit log that never stores secrets.
- **Production guards:** the API refuses to start in production with a default or short `SECRET_KEY`, and ignores demo-only headers.
- **Accessible:** WCAG AA text contrast in light and dark themes, labelled controls, visible focus rings, and reduced-motion support.

---

## 🚀 Run it locally

**Prerequisites:** Python 3.12+, Node.js 22+.

```bash
# 1. API (http://127.0.0.1:8081, interactive docs at /docs)
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8081

# 2. Web app (http://localhost:3000), in a second terminal
cd hub
copy .env.example .env            # points at http://127.0.0.1:8081/api/v1
npm install
npm run dev
```

Open http://localhost:3000 and click **Watch Demo**. Port 8000 is often reserved on Windows, which is why the API uses 8081.

### Turn on the AI copilot

Without a key, the copilot still answers with computed figures. To have answers worded by a model, set a provider and its key in `backend/.env`:

```bash
AI_PROVIDER=anthropic          # or openai | groq | gemini
ANTHROPIC_API_KEY=sk-ant-...   # the key variable that matches the provider
```

### Use your own data

Register an account, then go to **Finances → Import Statement** and upload a bank statement CSV. Sample files are in [`docs/sample-data/`](docs/sample-data/README.md):

- `fintwin-full-demo-statement.csv`: a June–December ledger for KPIs, merchants and anomalies.
- `fintwin-goals-assets-budgets.csv`: goals, assets, liabilities and budgets.

---

## ☁️ Deploy

### Render (one Blueprint)

[`render.yaml`](render.yaml) creates both services. In the Render dashboard choose **New → Blueprint**, pick this repo, and fill in the three values it asks for:

| Variable | Service | Value |
|---|---|---|
| `ANTHROPIC_API_KEY` | fintwin-api | Your AI key (leave empty for computed answers only) |
| `CORS_ORIGINS` | fintwin-api | `https://fintwin-web.onrender.com` (the web app's URL, no trailing slash) |
| `NEXT_PUBLIC_API_URL` | fintwin-web | `https://fintwin-api.onrender.com/api/v1` (the API's URL + `/api/v1`) |

If Render gives a service a different URL than its name, update these two URL values to the real ones. After changing `NEXT_PUBLIC_API_URL`, redeploy the web app with **Manual Deploy → Clear build cache & deploy**. On the free plan, services sleep after about 15 minutes idle and the demo database resets whenever the API restarts.

### Google Cloud Run (one script)

```bash
AI_PROVIDER=anthropic AI_API_KEY=sk-ant-... PROJECT_ID=my-project ./deploy/cloudrun.sh
```

Builds both images, deploys the API and web app, stores the signing key and AI key in Secret Manager, locks CORS to the web app's URL, and prints the public URL. Leave out the two AI variables to deploy with the AI off. Details: [`docs/deployment.md`](docs/deployment.md).

---

## 🧪 Tests & quality

```bash
cd backend && python -m pip install -r requirements-dev.txt && pytest -q
cd hub && npm test && npm run typecheck && npm run lint
```

The backend suite covers rate limits, login lockout, idempotency, optimistic locking, audit-log immutability, circuit breakers and retries, the LLM number guard, every anomaly detector, cross-user access (IDOR), risk scores, subscriptions, scenario comparison, background jobs and production guards.

<details>
<summary><b>📚 API reference, environment and operations</b></summary>

<br />

Interactive OpenAPI docs with every schema: http://127.0.0.1:8081/docs

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/demo` | One-click demo: a fresh, private, pre-filled twin |
| `GET /api/v1/forecasts` | Runway, explainable projections and shortage alerts |
| `POST /api/v1/scenarios` | What-if engine (saves history) |
| `POST /api/v1/scenarios/compare` | Compare 1–4 scenarios on one baseline |
| `GET /api/v1/scenarios/history` | Saved scenario results, newest first, paginated |
| `GET /api/v1/transactions` | Paginated ledger with search, filters and sorting |
| `POST /api/v1/anomalies/detect?method=` | `ensemble` \| `mad` \| `zscore` \| `isolation_forest` scan with votes and reasons |
| `GET /api/v1/anomalies?status=` | Review queue (`open` / `confirmed` / `dismissed`) |
| `POST /api/v1/anomalies/{id}/review` | Confirm, dismiss or reopen a flag |
| `GET /api/v1/subscriptions/intelligence` | Recurring, upcoming, price rises, forgotten and stopped payments |
| `GET /api/v1/risk/transactions` | Explainable 0–100 risk scores |
| `POST /api/v1/jobs` · `GET /api/v1/jobs[/{id}]` | Background jobs (202 Accepted, retries, dead-letter) |
| `POST /api/v1/imports/commit` | Idempotent with the `Idempotency-Key` header |
| `GET /metrics` · `GET /ready` | Prometheus metrics · database and job-worker readiness |

Errors always use `{"error": {"code", "message", "request_id"}}`: 409 `conflict` (stale edit), 413 `payload_too_large`, 429 rate limit or `login_locked` with `Retry-After`.

**Environment:** every variable is documented in [`backend/.env.example`](backend/.env.example): auth and admin (`AUTH_MODE`, `SECRET_KEY`, `ADMIN_EMAILS`), AI (`AI_PROVIDER`, the matching `*_API_KEY`, `AI_MODEL`, timeouts and cost settings), hardening (`RATE_LIMIT_*`, `REDIS_URL`, `MAX_REQUEST_BYTES`, login lockout), jobs (`JOB_WORKERS`, `JOB_MAX_ATTEMPTS`) and observability (`LOG_FORMAT`, `LOG_LEVEL`, `METRICS_TOKEN`).

**Migrations:** local SQLite databases upgrade on startup. For Postgres or any managed database run `cd backend && alembic upgrade head`.

**More docs:** [features guide](docs/FEATURES_GUIDE.md) · [page workflows](docs/WORKFLOW.md) · [platform architecture](docs/ARCHITECTURE_PLATFORM.md) · [hardening ADR](docs/adr/0001-platform-hardening.md) · [resilience and AI guardrails ADR](docs/adr/0002-resilience-jobs-ai-guardrails.md)

</details>

---

## 🗺️ Roadmap

- **Bank connections** through India's Account Aggregator framework, so statements arrive without CSV exports.
- **Managed Postgres** as the default production database (the schema and migrations are already in place).
- **Smarter categorisation:** fuzzy merchant matching and a learned categoriser with confidence-based abstention.
- **Seasonal forecasting** for income and spending that varies by month.

---

## 📖 References

**Methods**

1. B. Iglewicz and D. C. Hoaglin, *How to Detect and Handle Outliers*, ASQC Basic References in Quality Control, vol. 16. Milwaukee, WI: ASQC Quality Press, 1993. *(Modified z-score and the 3.5 cut-off.)*
2. P. J. Rousseeuw and C. Croux, "Alternatives to the Median Absolute Deviation," *Journal of the American Statistical Association*, vol. 88, no. 424, pp. 1273–1283, 1993. *(MAD as a robust scale estimate; the 1.4826 consistency constant.)*
3. F. T. Liu, K. M. Ting and Z.-H. Zhou, "Isolation Forest," in *Proc. 8th IEEE International Conference on Data Mining (ICDM)*, pp. 413–422, 2008. doi:10.1109/ICDM.2008.17

**Software**

4. F. Pedregosa *et al.*, "Scikit-learn: Machine Learning in Python," *Journal of Machine Learning Research*, vol. 12, pp. 2825–2830, 2011.
5. C. R. Harris *et al.*, "Array programming with NumPy," *Nature*, vol. 585, pp. 357–362, 2020. doi:10.1038/s41586-020-2649-2
6. Frameworks and libraries: [Next.js](https://nextjs.org) · [React](https://react.dev) · [TypeScript](https://www.typescriptlang.org) · [Tailwind CSS](https://tailwindcss.com) · [TanStack Query](https://tanstack.com/query) · [Recharts](https://recharts.org) · [Three.js](https://threejs.org) · [FastAPI](https://fastapi.tiangolo.com) · [Pydantic](https://docs.pydantic.dev) · [SQLAlchemy](https://www.sqlalchemy.org) · [Alembic](https://alembic.sqlalchemy.org) · [Uvicorn](https://www.uvicorn.org) · [Lucide](https://lucide.dev)

**Prior art reviewed:** open-source personal finance projects informed Indian CSV header detection, staged imports with duplicate flagging, confidence abstention, human review of anomalies, and shared-versus-private household data. See [`docs/reference-research.md`](docs/reference-research.md).

<div align="center">

<br />

**FinTwin AI**: built for Vibethon, with numbers you can trust.

</div>
