This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Run the backend

The API lives in the sibling `backend` folder (FastAPI + SQLite). It seeds demo data on startup and serves OpenAPI docs at `/docs`.

From the repo root:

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

Install dependencies, copy env, then start the server. On Windows, call pip through Python (`python -m pip`) — a direct `pip` command is often blocked by Application Control.

```bash
python -m pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8081
```

On macOS / Linux, use `cp .env.example .env` instead of `copy`. Port **8000** is frequently reserved on Windows (`WinError 10013`); **8081** is the local default.

The API will be at:

- Root: [http://127.0.0.1:8081/](http://127.0.0.1:8081/)
- Health: [http://127.0.0.1:8081/health](http://127.0.0.1:8081/health)
- Docs: [http://127.0.0.1:8081/docs](http://127.0.0.1:8081/docs)

Point the hub at the API by copying `hub/.env.example` to `hub/.env` (defaults to `http://127.0.0.1:8081/api/v1`). Then run `npm run dev` in `hub` as above.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
