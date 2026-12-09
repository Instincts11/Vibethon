<div align="center">

<img src="hub/app/icon.svg" alt="FinTwin AI logo" width="96" height="96" />

# FinTwin AI

## 💜 Every "what if?" about your money, answered honestly.

<a href="#%EF%B8%8F-how-the-ai-stays-honest"><img src="https://readme-typing-svg.demolab.com?font=Inter&weight=700&size=22&duration=2800&pause=900&color=A855F7&center=true&vCenter=true&width=640&lines=Every+number+computed.+Never+guessed.;Will+I+make+rent+if+my+salary+is+late%3F;Simulate+life+decisions+before+you+make+them.;Just+ask+out+loud%3A+voice+built+in." alt="Every number computed. Never guessed." /></a>

Understand your spending, forecast your runway and test life decisions before you make them. Ask by typing or by voice. Every figure is computed from your own ledger, never guessed by a language model.

**🔗 Live demo (Google Cloud Run): https://fintwin-web-hqpjy73goa-el.a.run.app**

<br />

<img src="https://img.shields.io/badge/✅_tests-464_passing-22c55e?style=for-the-badge" alt="464 tests passing" />
<img src="https://img.shields.io/badge/📈_coverage-82%25-10b981?style=for-the-badge" alt="82% backend coverage" />
<img src="https://img.shields.io/badge/♿_WCAG-AA_contrast-0ea5e9?style=for-the-badge" alt="WCAG AA contrast" />
<br />
<img src="https://img.shields.io/badge/🔐_secrets_in_repo-0-f59e0b?style=for-the-badge" alt="Zero secrets in repo" />
<img src="https://img.shields.io/badge/🧮_invented_numbers-0-c026d3?style=for-the-badge" alt="Zero invented numbers" />
<img src="https://img.shields.io/badge/🎙️_voice-free_%26_unlimited-ef4444?style=for-the-badge" alt="Free unlimited voice" />
<br />
<img src="https://img.shields.io/badge/Deployed_on-Google_Cloud_Run-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white" alt="Deployed on Google Cloud Run" />

<br /><br />

<b>Built with</b>

<a href="#%EF%B8%8F-architecture"><img src="https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,python,fastapi,sqlite,postgres,docker,gcp&perline=10" alt="Next.js, React, TypeScript, Tailwind, Python, FastAPI, SQLite, Postgres, Docker, Google Cloud" /></a>

<img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
<img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 19" />
<img src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript strict" />
<img src="https://img.shields.io/badge/Python-3.12-FFD43B?style=flat-square&logo=python&logoColor=3776AB" alt="Python 3.12" />
<img src="https://img.shields.io/badge/FastAPI-0.165+-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
<img src="https://img.shields.io/badge/LiveKit-voice-FF6352?style=flat-square&logo=webrtc&logoColor=white" alt="LiveKit voice" />
<img src="https://img.shields.io/badge/Whisper_+_Kokoro-local_speech-8B5CF6?style=flat-square" alt="Local Whisper and Kokoro speech" />

<br /><br />

[**Judge it in 60 seconds**](#-judge-it-in-60-seconds) · [**Evaluation scorecard**](#-evaluation-scorecard) · [**How the AI stays honest**](#%EF%B8%8F-how-the-ai-stays-honest) · [**Architecture**](#%EF%B8%8F-architecture) · [**Run locally**](#-run-it-locally)

</div>

---

## 💡 The problem

Money questions are rarely "what did I spend?". They are **"what happens if…?"**

- *My salary is a month late. Will I still make rent?*
- *Can I afford a new EMI, or the laptop I want?*
- *Why did my spending jump, and which subscription went up?*

Budgeting apps only look backwards. General AI chatbots answer the future fluently, but they **guess the numbers**. When it's your money, a confident wrong balance is worse than no answer at all.

## ✨ The solution: a digital twin of your finances

FinTwin builds a live model of your financial life (income, spending, merchants, bills, assets, liabilities and goals) from your own bank statements. You can then **understand**, **forecast** and **simulate** it in plain language. Every feature serves that one goal: trustworthy answers about *your* money.

| | Capability | Why it matters for the problem |
|---|---|---|
| 📊 | **Understand:** net worth, cash flow, savings rate, a 0–100 health score, spending by category and merchant | You can't plan without an honest picture of today. Every total links back to its transactions. |
| 🔮 | **Forecast:** cash-flow projection, **financial runway**, shortage alerts | Answers "how long am I safe?" before a problem arrives. |
| 🧪 | **Simulate:** 9 what-if scenarios (salary delay, job loss, new EMI, rent rise, emergency, major purchase…), up to 4 side by side | Lets you test a decision *before* you make it. |
| 🕵️ | **Protect:** 4-detector anomaly ensemble, explainable 0–100 risk scores, subscription intelligence | Catches the surprises that break a plan: unusual charges, price rises, forgotten subscriptions. |
| 💬 | **Ask:** a chat copilot that answers only from your data, with **every number verified** | Plain-language access to all of the above. Off-topic questions are refused, not guessed. |
| 🎙️ | **Talk:** hands-free voice chat in the same panel, using the same verified engine, free in any Chrome or Edge browser | The same answers for users who prefer, or need, to speak rather than type. |
| 👨‍👩‍👧 | **Share:** household goals and budgets, with private ledgers kept private | Money decisions are often made together. |

---

## 🏁 Judge it in 60 seconds

No sign-up, no setup:

1. Open the live demo and click **Watch Demo**. You get a private twin, pre-filled with six months of realistic data, that only you can see.
2. **Overview:** check the health score, cash-flow trend and spending by category.
3. **Ask FinTwin** (chat button, bottom right): *"Why did my expenses increase?"* The answer carries a **verified** badge. Then try *"Tell me a joke"*: it is politely refused, because FinTwin only answers from your data.
4. **Simulations → What-If Lab:** run a *salary delay* and watch the runway chart move. **Compare Scenarios** puts up to four on one chart.
5. **Intelligence → Anomalies:** run the *ensemble* scan. Each flag shows which detectors voted and why, for example *"₹12,450 is 6.1× the usual Health spend"*.
6. **Voice** (Chrome or Edge, needs a microphone): press the mic in the chat and ask *"What's my health score?"* Say *"Thank you"* to end the call with a friendly goodbye.

---

## 🛡️ How the AI stays honest

Most "AI finance" apps let the model do the maths. **FinTwin never does.** Numbers come from deterministic code running on your ledger. A language model may only *reword* that answer, and the rewording is then checked.

```mermaid
flowchart LR
    Q["Your question<br/>(typed or spoken)"] --> S{"Scope guard:<br/>about your money?"}
    S -- no --> X["Polite refusal<br/>no data read, no model call"]
    S -- yes --> R["Intent routing<br/>(approved tools only)"]
    R --> C["Deterministic engine<br/>Decimal maths on your ledger"]
    C --> F["Facts + evidence"]
    F --> L["Optional LLM rewording<br/>(no tools, no writes)"]
    L --> G{"Number guard:<br/>is every figure<br/>in the facts?"}
    G -- yes --> A1["✅ AI-worded, verified"]
    G -- no --> A2["🔒 Computed answer instead"]
    C -. "AI off or unavailable" .-> A3["🧮 Computed answer"]
```

1. **Scope guard:** only questions about the user's own finances are answered. Off-topic ones get a refusal without touching the database or any model ([`intelligence.py`](backend/app/services/intelligence.py), with a 66-question golden set in [`test_copilot_scope.py`](backend/tests/test_copilot_scope.py)).
2. **Grounding:** the model only ever sees the computed facts for the signed-in user.
3. **Prompt-injection fencing:** the question is passed as quoted, untrusted data; known injection patterns are blocked outright.
4. **Structured output:** the reply must be JSON matching a strict schema.
5. **Number guard:** every number in the reply must already exist in the facts. One new figure and the reply is discarded ([`copilot_ai.py`](backend/app/services/copilot_ai.py)).
6. **No power:** the model has no tools and no write access. It cannot move money or change a balance.

Voice follows the same rule: a spoken turn is added to the chat **only** when it is a verified answer. Unclear audio gets *"Sorry, I didn't catch that"* instead of a guess.

---

## 🏆 Evaluation scorecard

How FinTwin meets each of the six judging criteria, with the code to check.

| Criterion | What we did | Evidence |
|---|---|---|
| **01 Code quality** | Lint-clean with zero warnings (Ruff, ESLint, `tsc` strict), CI on every push, one router per domain, pages split into small components, typed contracts end to end | [Code quality](#-01-code-quality) · [`ruff.toml`](ruff.toml) · [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |
| **02 Security** | No secrets in code, validated inputs, scoped short-lived tokens, rate limits, IDOR tests, LLM guardrails | [Security](#-02-security) · [`docs/security.md`](docs/security.md) |
| **03 Efficiency** | Deterministic answers before any AI call, Decimal maths, paginated queries, local speech models with capped threads | [Efficiency](#-03-efficiency) |
| **04 Testing** | **464 automated tests**, 82% backend coverage, golden sets for scope and speech, a live end-to-end voice test | [Testing](#-04-testing) · [`docs/testing.md`](docs/testing.md) |
| **05 Accessibility** | Semantic landmarks, skip link, 120+ ARIA attributes, keyboard navigation, WCAG AA contrast, reduced motion, voice as an alternative input | [Accessibility](#-05-accessibility) |
| **06 Problem alignment** | Every feature answers "what happens to *my* money if…?"; the copilot refuses anything else | [The solution](#-the-solution-a-digital-twin-of-your-finances) |

### 🧹 01. Code quality

- **Clear layers:** HTTP routes (`api/`) → domain services (`services/`) → models (`models/`). Financial logic never lives in a route handler.
- **Typed end to end:** Pydantic 2 schemas on the API, TypeScript `strict` mode in the web app, typed API client in [`hub/lib/api.ts`](hub/lib/api.ts).
- **One error format:** every API error uses one envelope, `{"error": {"code", "message", "request_id"}}`.
- **Documented decisions:** [platform hardening](docs/adr/0001-platform-hardening.md) and [resilience and AI guardrails](docs/adr/0002-resilience-jobs-ai-guardrails.md) ADRs, plus [formulas](docs/financial-formulas.md) and [algorithms](docs/algorithms.md).

#### How we raised code quality in this release

| Area | Before | After |
|---|---|---|
| **Python lint** | No shared rules | [`ruff.toml`](ruff.toml) with 11 rule families (pyflakes, bugbear, bandit security, import order, modern syntax, simplifications and more): **0 findings**. Of 282 initial findings, all but a few were fixed in code; each remaining exception is documented with its reason |
| **Formatting** | Mixed styles | `ruff format` across all 97 Python files and an [`.editorconfig`](.editorconfig) for every editor |
| **Broad `except`** | Allowed silently | Rule `BLE001` is on: each broad catch states why on the same line, or logs the error |
| **API routes** | One 700-line `router.py` | [One module per domain](backend/app/api/v1): `finance`, `intelligence`, `simulations`, `imports`, `jobs`, `feedback`, `voice`, `system`, with request bodies in `schemas.py`. The largest is 175 lines |
| **Web pages** | Finances 2,357 lines, Overview 1,820, Intelligence 1,229 | 203, 99 and 137 lines. Each panel is its own component in [`components/finances`](hub/components/finances), [`components/overview`](hub/components/overview) and [`components/intelligence/workspace`](hub/components/intelligence/workspace) |
| **Overview data** | 20 local variables computed inside the page | One typed view model, [`deriveOverview()`](hub/components/overview/model.ts), so each section receives `{ model }` and reads only what it needs |
| **Test isolation** | One suite read a local database file | Every suite builds its own in-memory database, so tests pass on a clean checkout |
| **CI** | Manual checks | [GitHub Actions](.github/workflows/ci.yml) runs Ruff lint and format, pytest with coverage, ESLint, `tsc`, web tests and a production build on every push |
| **Small safety fixes** | `zip()` without length checks, a loop closure, fire-and-forget tasks | `zip(strict=True)`, `itertools.pairwise`, bound closure variables and stored task references |

Check it yourself:

```bash
ruff check . && ruff format --check .          # Python: 0 findings
cd hub && npm run lint && npm run typecheck     # Web: 0 warnings, 0 type errors
```

### 🔒 02. Security

- **No secrets in the repository.** Only `.env.example` files are committed. In production, Cloud Run reads the signing key and the AI key from **Secret Manager** ([`deploy/cloudrun.sh`](deploy/cloudrun.sh)).
- **Production guards:** the API refuses to start in production with a default or short `SECRET_KEY`, and ignores demo-only headers.
- **Input validation:** every request body is a Pydantic schema; request size limits; CSV imports are parsed and validated before anything is written; questions are length-capped.
- **Access control:** every query is scoped to the signed-in user, with cross-user (IDOR) tests. Household members never see each other's private ledgers.
- **Abuse protection:** per-user and per-IP rate limits, login lockout with `Retry-After`, idempotent imports, optimistic locking, and an append-only audit log that never stores secrets.
- **Least-privilege voice:** the voice agent receives a short-lived token that can call **only** the chat endpoint. Browser tokens allow the microphone only, rooms are private, session recording is off, and each room is deleted when the call ends.
- **Never collects** bank passwords, UPI PINs, OTPs or CVVs. Data comes only from statements you import. The model has no tools and writes no SQL.

### ⚡ 03. Efficiency

- **Compute first, AI optional:** answers come from deterministic code. The language model is an optional rewording step, and off-topic questions are refused before any database or model call.
- **Exact and cheap maths:** `Decimal` with half-up rounding for money; NumPy for detectors. Isolation Forest uses scikit-learn when present, otherwise a small bundled NumPy implementation, so there's no heavy dependency.
- **Bounded work:** paginated ledger queries, capped retries, circuit breakers and timeouts on external calls, background jobs for long scans.
- **Few round trips:** creating a demo twin takes 21 SQL statements, down from 73, by batching look-ups and inserts; pooled database connections are health-checked and recycled before the serverless database idles them out.
- **Lean voice:** speech runs inside the worker with small int8 models (Whisper `base.en` 141 MB, Kokoro 88 MB). Threads are capped so audio never starves; a warm process starts calls in about 3 s; replies stream clause by clause, so the first words play in about 1.5 s.
- **Client caching:** TanStack Query caches and de-duplicates API calls in the web app.

### 🧪 04. Testing

**464 automated tests, all passing.**

| Suite | Tests | What it covers |
|---|---|---|
| Backend (pytest) | **245**, 82% line coverage | Formulas, anomaly detectors, risk scores, subscriptions, scenarios, rate limits, login lockout, idempotency, optimistic locking, audit-log immutability, IDOR, production guards, LLM number guard, voice tokens, and a **golden set** of in-scope, off-topic, greeting and closing questions with the tool each must reach |
| Web app (Node test runner) | **63** | Voice event parsing (malformed events dropped), browser voice routing (only verified answers reach the chat, thank-you ends the call), unclear-speech detection, speakable rupees and dates, error messages, browser-support checks |
| Voice agent (pytest) | **156** | Speech routing golden set (noise, unclear, cut-off, off-topic, thank-you), only verified answers reaching the chat, engine errors, quota fallback, and a real **round trip where Kokoro speaks a question and Whisper must hear it back word for word** |
| Live end to end | script | [`smoke_e2e.py`](voice-agent/scripts/smoke_e2e.py) joins a real LiveKit room and checks the greeting, an off-topic refusal, background noise, one verified answer, and a warm goodbye |

```bash
cd backend     && pip install -r requirements-dev.txt && pytest -q          # 245 tests + coverage
cd hub         && npm test && npm run typecheck && npm run lint            # 63 tests, types, lint
cd voice-agent && pip install -r requirements-dev.txt && pytest -q          # 156 tests
```

### ♿ 05. Accessibility

- **Semantic HTML:** `header`, `nav`, `main`, `aside`, `section`, `form`, `label` and real `button` elements throughout.
- **Keyboard first:** a **Skip to main content** link is the first tab stop; every control is reachable by keyboard; focus rings stay visible (`:focus-visible`).
- **ARIA where it adds meaning:** 120+ ARIA attributes, including dialogs, tab lists, radio groups for the voice picker, `aria-pressed` on mute, and `aria-live` status for the voice assistant ("Listening", "Thinking", "Speaking").
- **Contrast:** WCAG AA text contrast in both light and dark themes.
- **Motion:** animations respect `prefers-reduced-motion`.
- **More than one way in:** type or speak. Every spoken answer also appears as text in the chat, and the voice bar shows a caption of what was heard.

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
| Health score | 0–100 from cash flow, emergency fund, open anomalies and goals, with the reason for every point |

### Anomaly detection: four detectors, one vote

| Detector | How it works |
|---|---|
| **Robust z-score (MAD)** | Distance from the median in units of 1.4826 × MAD; flagged at \|z\| ≥ 3.5 [1, 2]. A few large payments can't skew it. |
| **Classic z-score** | Mean and standard deviation, as a baseline. |
| **Isolation Forest** | 150 random trees isolate outliers using amount, usual merchant spend and timing [3]. |
| **Ensemble** (default) | Flags a transaction when at least two detectors agree, or when the MAD score alone is extreme. |

You confirm or dismiss each flag, and your reviews feed back into the risk score. Each debit's 0–100 risk score is built from **8 named signals**, each adding points *and* a reason. A score points to what to check first; it is **not** a fraud verdict.

### Voice: free, two ways, no quota

Voice chat picks the best engine available, and both cost nothing:

| Mode | When | How it works |
|---|---|---|
| **Browser voice** (live demo) | No voice server configured | The browser's built-in speech recognition (Web Speech API) hears the question, the **same verified chat endpoint** answers it, and the browser's speech synthesis reads it aloud. No server, no key, no bill. |
| **Voice agent** | LiveKit configured | A Python worker runs local open-source models, shown below. No audio leaves your infrastructure. |

Both modes behave the same: only verified answers enter the chat, unclear speech gets *"Sorry, I didn't catch that"*, off-topic questions are refused, and *"thank you"* ends the call with a warm goodbye.

```
Browser mic ──WebRTC──▶ LiveKit room ◀── voice agent (Python)
                                          │ Silero VAD    when you stop talking
                                          │ Whisper       speech → question      (local, MIT)
                                          │ FinTwin API   question → verified answer
                                          ▼ Kokoro        answer → speech         (local, Apache-2.0)
Browser ◀── audio + answer cards in the chat
```

In agent mode, both speech models run inside the agent: no speech API key, no per-request bill, no daily limit, and no audio sent to a speech service. Details: [`voice-agent/README.md`](voice-agent/README.md).

---

## 🏗️ Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        UI["Next.js 16 · React 19 · TypeScript (strict)<br/>Tailwind 4 · TanStack Query · Recharts"]
    end

    subgraph Run["Google Cloud Run"]
        WEB["fintwin-web<br/>(Next.js)"]
        subgraph API["fintwin-api · FastAPI · Python 3.12"]
            direction TB
            AUTH["Auth · rate limits · lockout<br/>size limits · audit log"]
            ENGINE["Deterministic engines<br/>overview · forecasts · what-if"]
            INTEL["Intelligence<br/>anomalies · risk · subscriptions"]
            COPILOT["Copilot<br/>scope guard · tool routing · number guard"]
        end
    end

    DB[("Neon serverless Postgres (free tier)<br/>SQLAlchemy 2 · pg8000<br/>SQLite for local dev")]
    SM["Secret Manager"]
    LLM["LLM (optional)<br/>Claude · OpenAI · Groq · Gemini"]
    VOICE["Voice agent (optional)<br/>LiveKit · Whisper · Kokoro"]

    UI --> WEB
    UI -- "REST /api/v1 (JWT)" --> AUTH
    AUTH --> ENGINE & INTEL & COPILOT
    ENGINE & INTEL --> DB
    COPILOT --> ENGINE
    COPILOT -. "facts only, verified reply" .-> LLM
    SM -. "signing key, AI key" .-> API
    UI <-. "WebRTC audio" .-> VOICE
    VOICE -- "chat-only scoped token" --> COPILOT
```

### Repository layout

```
backend/        FastAPI API: one router per domain (app/api/v1), domain services (app/services), models, migrations, tests
hub/            Next.js web app: thin pages (app), one component per panel (components), hooks, typed API client (lib), tests
voice-agent/    Optional LiveKit voice worker: local Whisper + Kokoro, tests, end-to-end smoke test
.github/        CI: lint, format, type checks, tests and a production build on every push
deploy/         cloudrun.sh: one-command Google Cloud Run deployment with Secret Manager
docs/           Architecture, formulas, algorithms, security, testing, ADRs, sample data
```

---

## 🚀 Run it locally

**Prerequisites:** Python 3.12+, Node.js 22+.

```bash
# 1. API (http://127.0.0.1:8081, interactive docs at /docs)
cd backend
python -m venv .venv
.venv\Scripts\activate            # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env            # macOS/Linux: cp .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8081

# 2. Web app (http://localhost:3000), in a second terminal
cd hub
copy .env.example .env            # points at http://127.0.0.1:8081/api/v1
npm install
npm run dev
```

Open http://localhost:3000 and click **Watch Demo**. (The API uses port 8081 because 8000 is often reserved on Windows.)

**Optional AI wording:** without a key, the copilot answers with computed figures. To have answers worded by a model, set `AI_PROVIDER` (`anthropic`, `openai`, `groq` or `gemini`) and the matching key in `backend/.env`.

**Optional voice:** add `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` to `backend/.env` (LiveKit's free tier is enough), then in a third terminal:

```bash
cd voice-agent
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
python agent.py download-files    # voice-activity model; Whisper and Kokoro download on first start
python agent.py dev
```

**Your own data:** register, then **Finances → Import Statement** and upload a bank statement CSV. Samples are in [`docs/sample-data/`](docs/sample-data/README.md).

---

## ☁️ Deploy to Google Cloud Run

```bash
PROJECT_ID=my-project ./deploy/cloudrun.sh
# with AI wording:
AI_PROVIDER=anthropic AI_API_KEY=... PROJECT_ID=my-project ./deploy/cloudrun.sh
# with a free Neon Postgres database, so data survives restarts:
DATABASE_URL='postgresql://...neon.tech/neondb?sslmode=require' PROJECT_ID=my-project ./deploy/cloudrun.sh
```

The script builds both images, deploys **fintwin-web** to Cloud Run in Mumbai (`asia-south1`) and **fintwin-api** next to its database (Singapore, `asia-southeast1`, when `DATABASE_URL` is set: one round trip per query instead of a cross-region hop, which took dashboard requests from about 10 s to about 1 s), generates the signing key in **Secret Manager**, stores the AI key and database URL there too, locks CORS to the web app's two Cloud Run addresses, and prints the public URL. The live demo runs entirely on free tiers: Cloud Run, Neon Postgres, Groq and browser speech. Details: [`docs/deployment.md`](docs/deployment.md).

<details>
<summary><b>📚 API reference and configuration</b></summary>

<br />

Interactive OpenAPI docs with every schema: `/docs` on the API.

| Endpoint | Purpose |
|---|---|
| `POST /api/v1/auth/demo` | One-click demo: a fresh, private, pre-filled twin |
| `POST /api/v1/intelligence/chat` | Copilot: scope guard, verified answer, provenance badge |
| `GET /api/v1/forecasts` | Runway, explainable projections and shortage alerts |
| `POST /api/v1/scenarios` · `POST /api/v1/scenarios/compare` | What-if engine; compare 1–4 scenarios |
| `GET /api/v1/transactions` | Paginated ledger with search, filters and sorting |
| `POST /api/v1/anomalies/detect?method=` | `ensemble` \| `mad` \| `zscore` \| `isolation_forest` scan with votes and reasons |
| `POST /api/v1/anomalies/{id}/review` | Confirm, dismiss or reopen a flag |
| `GET /api/v1/subscriptions/intelligence` | Recurring, upcoming, price rises, forgotten and stopped payments |
| `GET /api/v1/risk/transactions` | Explainable 0–100 risk scores |
| `GET /api/v1/voice/config` · `POST /api/v1/voice/session` | Voice availability; private LiveKit room with a scoped agent token |
| `POST /api/v1/imports/commit` | Idempotent with the `Idempotency-Key` header |
| `GET /metrics` · `GET /ready` | Prometheus metrics · readiness |

Errors always use `{"error": {"code", "message", "request_id"}}`: 409 `conflict`, 413 `payload_too_large`, 429 rate limit or `login_locked` with `Retry-After`.

Every environment variable is documented in [`backend/.env.example`](backend/.env.example) and [`voice-agent/.env.example`](voice-agent/.env.example). For Postgres, run `cd backend && alembic upgrade head`.

More docs: [features guide](docs/FEATURES_GUIDE.md) · [page workflows](docs/WORKFLOW.md) · [platform architecture](docs/ARCHITECTURE_PLATFORM.md) · [AI orchestration](docs/ai-orchestration.md) · [database schema](docs/database-schema.md)

</details>

---

## 🗺️ Roadmap

- **Bank connections** through India's Account Aggregator framework, so statements arrive without CSV exports.
- **Read replicas and point-in-time restore** on Neon as usage grows (production already runs on Postgres).
- **Smarter categorisation** with confidence-based abstention.
- **Seasonal forecasting** for income and spending that vary by month.

---

## 📖 References

1. B. Iglewicz and D. C. Hoaglin, *How to Detect and Handle Outliers*, ASQC Quality Press, 1993. *(Modified z-score and the 3.5 cut-off.)*
2. P. J. Rousseeuw and C. Croux, "Alternatives to the Median Absolute Deviation," *JASA*, vol. 88, no. 424, pp. 1273–1283, 1993.
3. F. T. Liu, K. M. Ting and Z.-H. Zhou, "Isolation Forest," *Proc. IEEE ICDM*, pp. 413–422, 2008. doi:10.1109/ICDM.2008.17
4. Open-source models used by the voice agent: [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (MIT) and [Kokoro-82M via kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) (Apache-2.0).
5. Frameworks: [Next.js](https://nextjs.org) · [React](https://react.dev) · [FastAPI](https://fastapi.tiangolo.com) · [Pydantic](https://docs.pydantic.dev) · [SQLAlchemy](https://www.sqlalchemy.org) · [TanStack Query](https://tanstack.com/query) · [Recharts](https://recharts.org) · [LiveKit Agents](https://docs.livekit.io/agents/) · [NumPy](https://numpy.org)

<div align="center">

<br />

**FinTwin AI**: answers about your money that you can trust.

</div>
