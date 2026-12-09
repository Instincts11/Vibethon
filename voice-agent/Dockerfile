# FinTwin voice agent worker. Connects out to LiveKit; needs no inbound port.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1

WORKDIR /app
RUN useradd --create-home --uid 10001 agent

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY --chown=agent:agent . .
RUN mkdir -p /app/models && chown agent:agent /app/models
USER agent
# Bake plugin model files (Silero VAD) into the image so cold starts don't
# download them. Uses LiveKit's standalone downloader: no secrets at build time.
RUN python -m livekit.agents download-files
# Bake the free local voice (Kokoro, ~120 MB) and listener (Whisper base.en,
# ~140 MB) into the image too, so calls never wait on a download.
RUN python -m fintwin_voice.local_tts && python -m fintwin_voice.local_stt

EXPOSE 8090
CMD ["python", "agent.py", "start"]
