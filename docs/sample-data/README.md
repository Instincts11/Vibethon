# FinTwin sample CSV for full-page testing

## Files to use (import both)

| File | Fills |
|------|--------|
| **[`fintwin-full-demo-statement.csv`](./fintwin-full-demo-statement.csv)** | Ledger, income/expense KPIs, cashflow, merchants, categories, recurring, anomaly |
| **[`fintwin-goals-assets-budgets.csv`](./fintwin-goals-assets-budgets.csv)** | **Goals**, **Assets**, **Liabilities**, **Budgets** / pressure ranking |

Import order: statement first (optional), then twin pack — or twin pack alone if those cards are empty.

### What is in the file

| Pattern | Why it matters |
|---------|----------------|
| Monthly **salary** credits | Income KPIs, cashflow bars, savings rate |
| **Swiggy / Zomato / dining** | Food & Dining donut + merchants |
| **BigBasket** | Groceries |
| **Amazon** | Shopping |
| **Uber / Metro** | Transport |
| **Netflix / Spotify** | Subscriptions + recurring bills |
| **BSES / Jio** | Utilities + recurring bills |
| **Rent** | Rent category + recurring |
| **Healthcare clinic** (large) | Anomaly card on Overview / Intelligence |

### How to import

1. Sign in.
2. Finances → **Import Statement**.
3. Upload `fintwin-goals-assets-budgets.csv` → Commit (fills Goals / Assets & Liabilities / Budgets cards).
4. Upload `fintwin-full-demo-statement.csv` → pick account → Commit (fills ledger-driven cards).
5. Walk Finances tabs + Overview.

### What each page should show after commit

| Page | Cards fed by this CSV |
|------|------------------------|
| Overview | Income/expense KPIs, cashflow, spend mix, ledger, bills, anomaly |
| Finances → Transactions | Full ledger across months |
| Finances → Merchants / Categories | Named merchants & category slices |
| Finances → Income & Expenses | Multi-month trend |
| Intelligence | Anomaly, recurring, analytics, forecasts from cash history |
| Simulations | Liquidity / runway using balances + spend pattern |
| Household | Needs seed members (Bhanu); spend still rolls from personal twin |

### Still from seed (not CSV)

Goals, budgets, assets/liabilities, household members — these stay from the demo twin seed. Import fills the **ledger-driven** cards.