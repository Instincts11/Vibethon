# Deployment: Google Cloud Run

FinTwin runs as two Cloud Run services built from this repository:

| Service | Source | Image | Port |
|---|---|---|---|
| `fintwin-api` | `backend/Dockerfile` | Python 3.12 slim, FastAPI + Uvicorn, non-root user | 8080 |
| `fintwin-web` | `hub/Dockerfile` | Node 22 alpine, Next.js standalone server, non-root user | 8080 |

The **web app URL** (`https://fintwin-web-….run.app`) is the link to share or submit.

## One-command deploy

You need a Google Cloud project with billing enabled, plus `gcloud` (logged in with `gcloud auth login`) and `openssl`.

```bash
PROJECT_ID=your-project-id ./deploy/cloudrun.sh
# optional: REGION=asia-south1 (default)  ADMIN_EMAILS=you@example.com
```

The script ([deploy/cloudrun.sh](../deploy/cloudrun.sh)) is safe to re-run. It runs these steps in order:

1. Enables Cloud Run, Cloud Build, Artifact Registry and Secret Manager.
2. Creates a random 48-byte `SECRET_KEY` in **Secret Manager**. The key never appears in source, env files or the image. The API refuses to start with `APP_ENV=production` and a missing, default or short key.
3. Deploys the API from `backend/` with `APP_ENV=production`.
4. Builds the web image with Cloud Build ([hub/cloudbuild.yaml](../hub/cloudbuild.yaml)), passing `NEXT_PUBLIC_API_URL=<api-url>/api/v1` as a build argument, then deploys it.
5. Sets the API's `CORS_ORIGINS` to the web URL, so only the web app can call it from a browser.

It finishes by printing both URLs. Check the API at `<api-url>/ready`.

## Production behaviour

| Setting | Value | Why |
|---|---|---|
| `APP_ENV` | `production` | Enables HSTS and the production guards below. |
| `AUTH_MODE` | `demo` | Visitors can explore a shared, read-mostly showcase account without signing up. In production the `X-Demo-User` override is ignored and `POST /demo/seed?force=true` returns 403, so no one can impersonate users or wipe the demo. Set `AUTH_MODE=password` to require sign-in for everything. |
| `DATABASE_URL` | `sqlite:////tmp/fintwin.db` | Cloud Run's only writable path is in-memory `/tmp`, so data **resets when a new instance starts**. For durable data, set `DATABASE_URL` to a Cloud SQL Postgres URL. |
| `--max-instances 1` | (Cloud Run flag) | Keeps every request on the same SQLite file. Remove this once using Cloud SQL. |
| `LOG_FORMAT` | `json` | Structured logs that Cloud Logging parses. |

Optional variables are listed in [backend/.env.example](../backend/.env.example). Set them with `gcloud run services update fintwin-api --update-env-vars KEY=value`, or `--update-secrets` for keys:

- AI narration: `AI_PROVIDER` plus the matching API key, which should go in Secret Manager.
- `METRICS_TOKEN`
- `REDIS_URL`

## Local development

```bash
# API
cd backend && python -m venv .venv && .venv/Scripts/pip install -r requirements-dev.txt
.venv/Scripts/python -m uvicorn app.main:app --port 8081 --reload
# Web
cd hub && npm ci && npm run dev
```

For an optional local Postgres, start it with your own password: `POSTGRES_PASSWORD=… docker compose up -d`.
