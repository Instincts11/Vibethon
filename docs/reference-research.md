# Reference research

Inspected 2 Dec 2026. READMEs and repository roots were read where GitHub returned them. Algorithm source files were not line-reviewed unless noted. Public product marketing sites were not re-crawled in this pass.

## Adopted

- Indian CSV header detection, staged preview, duplicate flagging: Personal Finance Intelligence README.
- Confidence abstention and Decimal amounts: Finance Tracker README.
- Human confirm/dismiss for anomalies and recurring price-change thinking: AegisFinance README.
- Staged imports and household-style shared vs private boundary: local-first expense intelligence README.

## Rejected

- A second React/Vite frontend (`hub` is the only UI).
- SQLite as the production source of truth.
- `create_all` as the only migration strategy (Alembic env is present; local demo still bootstraps tables for speed).
- Keyword-only categorization.
- LLM-authored SQL.

## Incomplete inspections

- FinSight README body and model files were not fully retrieved; Isolation Forest and Holt-Winters remain optional later methods.
- PocketSmith, Monarch, Cleo, and YNAB pages were not fetched in this pass.
