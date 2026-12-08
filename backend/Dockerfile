# FinTwin API — Google Cloud Run image.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=8080 \
    APP_ENV=production \
    LOG_FORMAT=json \
    # Cloud Run's only writable path is in-memory /tmp: the demo database resets on
    # each new instance. Point DATABASE_URL at Cloud SQL for durable data.
    DATABASE_URL=sqlite:////tmp/fintwin.db

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY alembic.ini .
COPY alembic ./alembic
COPY app ./app

# Never run as root.
RUN useradd --create-home --uid 10001 fintwin
USER fintwin

EXPOSE 8080
# Cloud Run sets PORT; proxy headers give real client IPs to rate limiting/login lockout.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
