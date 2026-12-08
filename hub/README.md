# FinTwin hub (web app)

The Next.js front end for FinTwin AI: landing page, sign-in, dashboard (Overview, Finances, Intelligence, Simulations, Settings) and the floating AI copilot. It talks to the FastAPI backend in [`../backend`](../backend). For the full project overview, see the [root README](../README.md).

## Run it locally

You need the backend running first. From the repo root:

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment:

```bash
# Windows (PowerShell)
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Install dependencies, copy the env file, then start the API. On Windows, call pip through Python (`python -m pip`), because a direct `pip` command is often blocked by Application Control.

```bash
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8081
```

On macOS / Linux, use `cp .env.example .env` instead of `copy`. Port **8000** is often reserved on Windows (`WinError 10013`), so **8081** is the local default.

Then start the hub in a second terminal:

```bash
cd hub
copy .env.example .env   # points at http://127.0.0.1:8081/api/v1
npm install
npm run dev
```

Open http://localhost:3000 and click **Watch Demo**. You get a private twin, already filled with realistic data, without signing up.

The API is at:

- Health: http://127.0.0.1:8081/health
- Interactive docs (every endpoint and schema): http://127.0.0.1:8081/docs

## Where things live

| Path | What it is |
|---|---|
| `app/page.tsx` | Landing page |
| `app/login`, `app/register` | Sign-in and sign-up pages |
| `app/dashboard/*` | Overview, Finances, Intelligence, Simulations, Settings |
| `components/chat/` | The FinTwin copilot (floating and full-screen) |
| `components/landing/` | Landing page sections and the demo button |
| `lib/api.ts` | Typed client for the backend API |
| `lib/auth.tsx` | Session handling: sign in, sign up, demo, sign out |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server on port 3000 |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm test` | Unit tests |

Deployment to Google Cloud Run is covered in the [root README](../README.md#deploy-google-cloud-run).
