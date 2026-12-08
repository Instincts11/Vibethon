#!/usr/bin/env bash
# Deploy FinTwin to Google Cloud Run: API first, then the web app built against
# the API's URL, then lock the API's CORS to the web app's URL.
#
#   PROJECT_ID=my-project ./deploy/cloudrun.sh
#   PROJECT_ID=my-project REGION=asia-south1 ADMIN_EMAILS=me@example.com ./deploy/cloudrun.sh
#
# Turn the AI copilot on (recommended for a demo) by also passing a provider and
# its key. The key is stored in Secret Manager, never in an env file or image:
#   AI_PROVIDER=anthropic AI_API_KEY=sk-... PROJECT_ID=my-project ./deploy/cloudrun.sh
# AI_PROVIDER is one of anthropic | openai | groq | gemini. Re-running without
# AI_API_KEY keeps the key already stored.
#
# Needs: gcloud (logged in), openssl. Safe to re-run: every step is idempotent.
set -euo pipefail

PROJECT_ID="${PROJECT_ID:?Set PROJECT_ID to your Google Cloud project id}"
REGION="${REGION:-asia-south1}"
API_SERVICE="${API_SERVICE:-fintwin-api}"
WEB_SERVICE="${WEB_SERVICE:-fintwin-web}"
REPO="${REPO:-fintwin}"
SECRET_NAME="${SECRET_NAME:-fintwin-secret-key}"
ADMIN_EMAILS="${ADMIN_EMAILS:-}"
AI_PROVIDER="$(printf '%s' "${AI_PROVIDER:-none}" | tr '[:upper:]' '[:lower:]')"
AI_API_KEY="${AI_API_KEY:-}"
AI_SECRET_NAME="${AI_SECRET_NAME:-fintwin-ai-key}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

gcloud config set project "$PROJECT_ID" >/dev/null
echo "› Enabling services (Run, Cloud Build, Artifact Registry, Secret Manager)…"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com

if ! gcloud artifacts repositories describe "$REPO" --location "$REGION" >/dev/null 2>&1; then
  gcloud artifacts repositories create "$REPO" --repository-format=docker --location="$REGION"
fi

# JWT signing key lives in Secret Manager, never in env files or the image.
if ! gcloud secrets describe "$SECRET_NAME" >/dev/null 2>&1; then
  echo "› Creating a random SECRET_KEY in Secret Manager…"
  openssl rand -base64 48 | tr -d '\n' | gcloud secrets create "$SECRET_NAME" --data-file=-
fi
PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
gcloud secrets add-iam-policy-binding "$SECRET_NAME" \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role=roles/secretmanager.secretAccessor >/dev/null

SECRETS="SECRET_KEY=${SECRET_NAME}:latest"
case "$AI_PROVIDER" in
  none) echo "› AI copilot: off (answers are computed only). Set AI_PROVIDER and AI_API_KEY to turn it on." ;;
  anthropic|openai|groq|gemini)
    if [ -n "$AI_API_KEY" ]; then
      echo "› Storing the ${AI_PROVIDER} API key in Secret Manager…"
      if gcloud secrets describe "$AI_SECRET_NAME" >/dev/null 2>&1; then
        printf '%s' "$AI_API_KEY" | gcloud secrets versions add "$AI_SECRET_NAME" --data-file=- >/dev/null
      else
        printf '%s' "$AI_API_KEY" | gcloud secrets create "$AI_SECRET_NAME" --data-file=- >/dev/null
      fi
    elif ! gcloud secrets describe "$AI_SECRET_NAME" >/dev/null 2>&1; then
      echo "AI_PROVIDER=${AI_PROVIDER} needs AI_API_KEY on the first deploy." >&2
      exit 1
    fi
    gcloud secrets add-iam-policy-binding "$AI_SECRET_NAME" \
      --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
      --role=roles/secretmanager.secretAccessor >/dev/null
    KEY_VAR="$(printf '%s' "$AI_PROVIDER" | tr '[:lower:]' '[:upper:]')_API_KEY"
    SECRETS="${SECRETS},${KEY_VAR}=${AI_SECRET_NAME}:latest"
    echo "› AI copilot: on (${AI_PROVIDER})." ;;
  *) echo "Unknown AI_PROVIDER '${AI_PROVIDER}'. Use anthropic, openai, groq, gemini or none." >&2; exit 1 ;;
esac

echo "› Deploying API ($API_SERVICE)…"
# One instance: the demo SQLite database lives in that instance's /tmp.
gcloud run deploy "$API_SERVICE" --source "$ROOT/backend" --region "$REGION" \
  --allow-unauthenticated --max-instances 1 --memory 512Mi \
  --set-secrets "$SECRETS" \
  --set-env-vars "^|^APP_ENV=production|AUTH_MODE=demo|ADMIN_EMAILS=${ADMIN_EMAILS}|AI_PROVIDER=${AI_PROVIDER}"
API_URL="$(gcloud run services describe "$API_SERVICE" --region "$REGION" --format='value(status.url)')"

echo "› Building web image against ${API_URL}/api/v1…"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/${WEB_SERVICE}:$(date +%Y%m%d%H%M%S)"
gcloud builds submit "$ROOT/hub" --config "$ROOT/hub/cloudbuild.yaml" \
  --substitutions "_API_URL=${API_URL}/api/v1,_IMAGE=${IMAGE}"

echo "› Deploying web app ($WEB_SERVICE)…"
gcloud run deploy "$WEB_SERVICE" --image "$IMAGE" --region "$REGION" \
  --allow-unauthenticated --memory 512Mi
WEB_URL="$(gcloud run services describe "$WEB_SERVICE" --region "$REGION" --format='value(status.url)')"

echo "› Allowing only the web app origin on the API (CORS)…"
gcloud run services update "$API_SERVICE" --region "$REGION" --update-env-vars "CORS_ORIGINS=${WEB_URL}"

cat <<DONE

Deployed.
  Web app (submit this Cloud Run URL): ${WEB_URL}
  API:                                 ${API_URL}  (health: ${API_URL}/ready)
DONE
