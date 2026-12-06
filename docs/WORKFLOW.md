# FinTwin — All Pages Workflow

End-to-end map of every FinTwin hub page, how auth gates them, and which backend APIs feed each surface — including how Bhanu Priya’s static twin data reaches the UI.

## System shape

```mermaid
flowchart TD
  Landing["/ Landing"] --> Auth["/login or /register"]
  Auth -->|"JWT in localStorage + cookie"| DashLayout["/dashboard layout"]
  DashLayout --> Overview["/dashboard"]
  DashLayout --> Finances["/dashboard/finances"]
  DashLayout --> Intel["/dashboard/intelligence"]
  DashLayout --> Sims["/dashboard/simulations"]
  DashLayout --> Household["/dashboard/household"]
  DashLayout --> Settings["/dashboard/settings"]
  DashLayout -->|"POST /demo/seed"| Twin["Static twin ledger"]
  Twin --> APIs["overview / txns / chat / forecasts / household"]
  APIs --> DashLayout
```

- **Hub:** Next.js App Router in `hub/app`
- **API:** FastAPI at `/api/v1` (`backend/app/main.py`, `backend/app/api/v1/router.py`)
- **Client:** `hub/lib/api.ts` + `hub/lib/auth.tsx`

---

## Auth and access workflow

1. User registers/logs in → `POST /auth/login` or `/auth/register`
2. Token stored in **localStorage** + **cookie** `fintwin.access_token` (`hub/lib/api.ts`)
3. **Middleware** (`hub/middleware.ts`): cookie required for anything except `/`, `/login`, `/register`
4. **RequireAuth** (`hub/components/auth/require-auth.tsx`): dashboard layout validates via `GET /users/me`
5. For `amalvr090@gmail.com`, login/register also runs `ensure_static_twin` so the empty ledger gets the full demo twin (`backend/app/services/accounts.py`, `backend/app/services/seed.py`)

| Route | Access |
|-------|--------|
| `/`, `/login`, `/register` | Public |
| All `/dashboard/*` | Cookie + client session |

---

## Page-by-page workflow

### 1. Landing — `hub/app/page.tsx`

- **Shell:** `AppHeader` + `SiteFooter` (no AppShell)
- **Shows:** Hero, features, InAction, audience, ThreadBoard, FAQ/get-started
- **Data:** Mostly static marketing; ThreadBoard may call `api.seed()`; header search uses static `hub/lib/twin-answers.ts`
- **CTAs:** `/register`, `/dashboard` (unauthenticated → middleware → login)

### 2. Login / Register — `hub/app/login/page.tsx`, `hub/app/register/page.tsx`

- **UI:** `auth-page.tsx` + `auth-forms.tsx`
- **Flow:** submit → token + user → redirect `?next` or `/dashboard`
- **Bhanu path:** email `amalvr090@gmail.com` gets name **Bhanu Priya** and static twin if ledger is empty

### 3. Dashboard shell — `hub/app/dashboard/layout.tsx`

- Wraps children in `RequireAuth` → `AppShell` (header nav + main + footer)
- **Primary nav** (`hub/lib/nav.ts`): Overview · Finances · Intelligence · Simulations · Household (Settings via profile/footer)

### 4. Overview — `hub/app/dashboard/page.tsx`

```mermaid
sequenceDiagram
  participant Page as OverviewPage
  participant API as Backend
  Page->>API: POST /demo/seed
  Page->>API: GET /financial-data/overview
  Page->>API: GET /transactions
  API-->>Page: KPIs, cashflow, spend, bills, goals, anomalies, ledger
```

- Greeting, net worth / health ring, KPIs, cashflow bars, spend donut, activity tabs, assets/liabilities, insights, jump links
- Date range via `DateRangePicker`; provenance via `ProvenanceBanner`

### 5. Finances — `hub/app/dashboard/finances/page.tsx`

- **Seed** + `overview` + `transactions` + `merchants`
- **Tabs:** Transactions, Accounts, Income & Expenses, Merchants, Categories, Budgets, Assets & Liabilities, Goals, Import
- “Ask” strip deep-links to Intelligence with `?q=`

### 6. Intelligence — `hub/app/dashboard/intelligence/page.tsx`

- **Tabs:** AI Assistant (`POST /intelligence/chat`), Analytics, Anomalies, Recurring, Forecast (`GET /forecasts`), Reports (`POST /reports/generate`)
- Also uses overview + merchants (food panel)

### 7. Simulations — `hub/app/dashboard/simulations/page.tsx`

- **Tabs:** LiquidityOS, What-If Lab, Cash Flow Forecast, Financial Runway, Scenario History
- `GET /forecasts` for baseline; `POST /scenarios` for what-if vs chart

### 8. Household — `hub/app/dashboard/household/page.tsx`

- `GET /household` → members (Bhanu Priya / Amal V R / Arjun V R), combined KPIs, shared goals/bills, personal nested overview
- **Tabs:** Overview, Shared Accounts, Expenses, Budgets, Goals, Household Reports

### 9. Settings — `hub/app/dashboard/settings/page.tsx`

- `GET /users/me` for profile/prefs; notification toggles are local-only UI; sign out via auth

---

## Shared data pattern on dashboard pages

Almost every dashboard page does:

```ts
useQuery({ queryKey: ["seed"], queryFn: () => api.seed(), staleTime: Infinity });
```

Then loads live slices. Most KPIs/lists come from the fat **`GET /financial-data/overview`** response; thinner routes (`/goals`, `/budgets`, `/anomalies`, etc.) exist on the backend but are rarely called directly by pages.

**Static twin contents** (for Bhanu when ledger empty): 5 accounts, salary income, assets/liabilities, budgets, 3 goals, ~55 Jun–Dec 2026 transactions, recurring bills, healthcare anomaly, Priya Family household — seeded at API startup and again via `/demo/seed` / login ensure.

---

## Backend services behind the pages

| Domain | Service file |
|--------|----------------|
| Auth + twin ensure | `backend/app/services/accounts.py` |
| Demo seed / static ledger | `backend/app/services/seed.py` |
| Overview, txns, analytics | `backend/app/services/finance.py` |
| Chat + reports | `backend/app/services/intelligence.py` |
| Forecasts + scenarios | `backend/app/services/simulations.py` |
| Household rollup | `backend/app/services/household.py` |

Auth on data routes: Bearer JWT preferred; if missing and `AUTH_MODE=demo`, falls back to seeded `user_demo_priya` (`backend/app/core/dependencies.py`).

---

## Quick route cheat sheet

| Path | Role | Primary APIs |
|------|------|----------------|
| `/` | Marketing | Static (+ optional seed) |
| `/login`, `/register` | Auth | `/auth/*` |
| `/dashboard` | Twin home | seed, overview, transactions |
| `/dashboard/finances` | Money workspace | seed, overview, txns, merchants |
| `/dashboard/intelligence` | Ask + analytics | seed, overview, chat, forecasts, reports |
| `/dashboard/simulations` | What-if / runway | seed, forecasts, scenarios |
| `/dashboard/household` | Family view | seed, household |
| `/dashboard/settings` | Profile | `/users/me` |

---

## User walkthrough (each page)

### Before you start

1. Start backend (`uvicorn` on `:8081`) and hub (`next` on `:3000`).
2. Open `/register` or `/login`.
3. For the full static twin: use **Bhanu Priya** / `amalvr090@gmail.com` (or any account that already has seeded rows).
4. After sign-in you land on `/dashboard`. Every dashboard page silently calls `POST /demo/seed` once so the twin ledger exists.

---

### Landing `/`

1. Scroll hero → features → In Action → audience → ThreadBoard.
2. Header search answers from static demo copy (`twin-answers`), not live twin math.
3. **Watch Demo / Open twin** → `/dashboard` (needs sign-in).
4. **No data entry** on this page.

### Login `/login` · Register `/register`

1. Enter email + password (register also asks full name).
2. Submit → JWT saved → redirect to `/dashboard` (or `?next=`).
3. **What gets written:** user row + preferences.
4. **Special case:** `amalvr090@gmail.com` is renamed to Bhanu Priya and, if the ledger is empty, filled with the full static twin (accounts, txns, budgets, goals, household, anomaly).

### Overview `/dashboard`

**How it works**

1. Page loads → seed → `GET /financial-data/overview` + `GET /transactions`.
2. Pick a date range with the range picker; charts and KPIs refresh for that window.
3. Read net worth / health ring, cashflow bars, spend donut, activity tabs (ledger / bills / budgets / anomalies), assets & liabilities, insight chips.
4. Jump links send you into Finances / Intelligence / etc.

**Add data?** No. Overview is read-only over the twin.

### Finances `/dashboard/finances`

**How it works**

1. Use top tabs: Transactions · Accounts · Income & Expenses · Merchants · Categories · Budgets · Assets & Liabilities · Goals · Import.
2. **Transactions:** search/filter seeded ledger; sub-tabs for bills, recurring, anomalies, import history (history is informational only).
3. **Accounts / Income / Merchants / Categories / Budgets / Assets / Goals:** densified cards from overview + merchants APIs.
4. Ask strip → navigates to Intelligence with your question.

**Add / import data (current build)**

| Control | What it actually does |
|---------|------------------------|
| **Add Transaction** | Switches to Transactions tab — **no create form** |
| **Import Statement** | Opens Import tab — **preview chrome only**; no file picker; no commit |
| Quick Actions (Set Budget, Create Goal, …) | Jump to the related tab — **no create forms** |
| Backend `POST /imports` | CSV **parse/preview only**; hub does **not** call it yet |

So Finances is a **viewer** of seeded (or future imported) data today.

### Intelligence `/dashboard/intelligence`

**How it works**

1. **AI Assistant:** type a question → `POST /intelligence/chat` → answer from tools over your twin (does not invent balances).
2. **Analytics / Anomalies / Recurring:** charts and lists from overview (+ merchants for food).
3. **Forecast:** `GET /forecasts`.
4. **Reports:** pick kind → Generate → `POST /reports/generate` (narrative payload).

**Add data?** Chat/report messages are not ledger writes. You cannot create transactions from chat in this build.

### Simulations `/dashboard/simulations`

**How it works**

1. **LiquidityOS / Runway / Cash Flow Forecast:** baseline from `GET /forecasts`.
2. **What-If Lab:** choose scenario + delay → Run → `POST /scenarios` → chart compares to baseline.
3. **+ Create Scenario** only opens What-If Lab.

**Add data?** Scenario results are **ephemeral** (not saved into accounts/txns). Twin ledger unchanged.

### Household `/dashboard/household`

**How it works**

1. Loads `GET /household` — members, combined KPIs, shared goals/bills, personal nested overview.
2. Tabs: Overview · Shared Accounts · Expenses · Budgets · Goals · Household Reports.
3. Seeded members for Bhanu: **Bhanu Priya** (owner), **Amal V R**, **Arjun V R**.

**Add data?** **+ Add Member** is UI-only (no handler, no API). Members come from seed.

### Settings `/dashboard/settings`

**How it works**

1. Profile/prefs from `GET /users/me`.
2. Theme toggle works locally; notification switches are local React state only.
3. Sign out clears JWT.

**Add data?** No financial writes; prefs are not PATCH’d to the API in this build.

---

## How to insert / add data (truth for this build)

```mermaid
flowchart LR
  Register["Register / Login"] --> Ensure["ensure_static_twin for Bhanu email"]
  Startup["API startup"] --> Seed["seed_demo"]
  Pages["Dashboard pages"] --> SeedAPI["POST /demo/seed"]
  Ensure --> Ledger["Accounts, txns, budgets, goals, household"]
  Seed --> Ledger
  SeedAPI --> Ledger
  CSV["POST /imports CSV"] --> Preview["Preview only — not saved"]
  UIAdd["Add Transaction / Add Member / Import UI"] --> None["Not wired"]
```

### Ways data enters the database today

1. **Demo seed (primary)**  
   - Automatic on API boot (`seed_demo` in `main.py`).  
   - Automatic when any dashboard page calls `api.seed()`.  
   - Manual: `POST http://127.0.0.1:8081/api/v1/demo/seed` (optional `?force=true` for demo-user recreate paths).

2. **Auth twin ensure**  
   - Login/register for `amalvr090@gmail.com` (or `is_demo` users with empty ledger) runs `ensure_static_twin` → same static ledger.

3. **Not available yet**  
   - Manual create transaction / account / budget / goal / household member.  
   - CSV/PDF import **commit** (parser exists; UI + persist path not wired).  
   - Editing or deleting twin rows from the hub.

### Practical recipe for hackathon demos

1. Register or sign in as **`amalvr090@gmail.com`** (Bhanu Priya).  
2. Open Overview / Finances / Intelligence / Simulations / Household — all pages read the same seeded twin.  
3. To “reset” empty Bhanu data: sign out/in once, or call `POST /api/v1/demo/seed`, or restart the API.  
4. Do **not** expect Import Statement or Add Transaction to persist new money — those are placeholders until import commit + create APIs ship.

### If you need custom rows today (developer path)

Edit or extend `backend/app/services/seed.py` (`populate_static_twin` / transaction rows), restart the API or hit `/demo/seed`, then refresh the hub. That is the supported way to change twin content in this build.
