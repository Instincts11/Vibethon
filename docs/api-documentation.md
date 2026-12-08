# API documentation

Base path: `/api/v1`

Notable endpoints implemented in this slice:

- `GET /health`
- `POST /demo/seed`
- `GET /users/me`
- `GET /financial-data/overview`
- `GET /transactions`
- `GET /accounts`
- `GET /analytics/spending|merchants|comparison|cashflow`
- `POST /intelligence/chat`
- `GET /forecasts`
- `POST /scenarios`
- `GET /household`
- `POST /reports/generate`
- `POST /imports` (CSV preview)

All financial endpoints require the demo user until Clerk is configured.

## v0.3.0 intelligence & platform endpoints

The full table is in the [README](../README.md#intelligence--platform-apis-v030). Usage, request bodies and UI walkthroughs are in [FEATURES_GUIDE.md](FEATURES_GUIDE.md). Live schemas for every endpoint are at `/docs` (OpenAPI).
