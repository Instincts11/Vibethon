# Architecture

FinTwin AI is a modular monolith.

```
Next.js (hub/) → FastAPI (backend/) → PostgreSQL or local SQLite
```

- Five primary routes only: Overview, Finances, Intelligence, Simulations, Household.
- Settings is `/dashboard/settings`.
- SQLAlchemy and Alembic own the schema. Prisma is not used.
- The assistant calls typed tools. Tools run deterministic Python. The model does not invent figures.
- Local `AUTH_MODE=demo` until Clerk keys are supplied.
