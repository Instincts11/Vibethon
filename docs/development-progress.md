# Development progress

## Completed in this pass

- Stage 0 assessment of the existing `hub` Next.js app.
- Stage 1 foundation: FastAPI, SQLAlchemy 2, Alembic env, SQLite local default, Docker Compose PostgreSQL, health endpoint.
- Stage 2 application shell: five primary destinations matching `hub/public` comps, settings as a utility route.
- Stage 3–5 vertical slice: core models, labeled synthetic demo data, Overview and Finances wired to live APIs.
- Partial Stage 6: CSV preview parser. PDF/OCR not implemented.
- Partial Stage 7–11: Decimal formulas, recurring/anomaly seed records, LiquidityOS and What-If simulations, tool-backed assistant without unrestricted SQL.
- Partial Stage 12: household membership and authorization labels. Combined totals for unshared members are disclosed as mixed/estimated.

## Not implemented

- Clerk token verification (requires keys).
- PDF statement ingestion and Tesseract OCR.
- Persisted import confirm, user-specific ML model files, Isolation Forest, Holt-Winters.
- PDF report export.
- Production CI/CD and Neon deployment.

## How to run

Backend:

```bash
cd backend
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8081
```

Frontend:

```bash
cd hub
npm install
npm run dev
```

Open http://localhost:3000 and http://127.0.0.1:8081/docs.
