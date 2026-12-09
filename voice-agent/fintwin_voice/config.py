"""Worker configuration from the environment (validated once at start-up)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent

#: Terms Gemini STT would otherwise mishear in Indian personal-finance speech.
DEFAULT_VOCABULARY = [
    "FinTwin",
    "rupees",
    "lakh",
    "lakhs",
    "crore",
    "EMI",
    "SIP",
    "UPI",
    "NEFT",
    "GST",
    "runway",
    "net worth",
    "savings rate",
    "Swiggy",
    "Zomato",
    "Netflix",
    "Spotify",
    "Amazon",
    "Flipkart",
    "Uber",
    "Ola",
    "BigBasket",
    "Zepto",
    "Blinkit",
    "HDFC",
    "ICICI",
]


DEFAULT_TTS_MODELS = ("gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts", "gemini-3.1-flash-tts-preview")


class ConfigError(RuntimeError):
    pass


def load_env_files() -> None:
    """Load ``voice-agent/.env``, then ``backend/.env`` for local dev; real env vars win."""
    try:
        from dotenv import load_dotenv
    except ImportError:  # pragma: no cover - dependency is in requirements.txt
        return
    load_dotenv(HERE / ".env", override=False)
    load_dotenv(HERE.parent / "backend" / ".env", override=False)
    apply_runtime_defaults()


def apply_runtime_defaults() -> None:
    # google-genai 3.x defaults to the stable v1 API, which rejects the
    # speechConfig that Gemini TTS needs (HTTP 400 "Unknown name speechConfig"),
    # and the LiveKit TTS plugin does not pin a version. v1beta serves both
    # Gemini TTS and the Live STT model. An explicit setting still wins.
    os.environ.setdefault("GOOGLE_GENAI_API_VERSION", "v1beta")


@dataclass(frozen=True)
class AgentConfig:
    api_url: str
    google_api_key: str
    agent_name: str = "fintwin-voice"
    language: str = "en-IN"
    stt_model: str = ""
    #: Tried in order; each Gemini TTS model has its own quota, so when one is
    #: exhausted (free tier: a few requests a minute) the next one speaks.
    tts_models: tuple[str, ...] = DEFAULT_TTS_MODELS
    #: "local" (default): Kokoro inside the worker, free with no quota.
    #: "gemini": Gemini TTS, with Kokoro taking over when its quota runs out.
    tts_provider: str = "local"
    tts_model_dir: str = ""
    #: "local" (default): Whisper inside the worker, free with no quota.
    #: "gemini": Gemini Live transcription (needs GOOGLE_API_KEY; free tier is throttled).
    stt_provider: str = "local"
    whisper_model: str = "base.en"
    #: Call processes kept loaded and ready (each ~475 MB with the local models).
    idle_processes: int = 1

    @property
    def uses_gemini(self) -> bool:
        return "gemini" in (self.stt_provider, self.tts_provider)

    request_timeout_seconds: float = 25.0
    user_away_seconds: float = 30.0
    #: Worker health/metrics HTTP port. LiveKit's default (8081) is the API's
    #: local port, so the worker uses its own.
    health_port: int = 8090
    vocabulary: list[str] = field(default_factory=lambda: list(DEFAULT_VOCABULARY))

    @classmethod
    def from_env(cls, env: dict[str, str] | None = None) -> AgentConfig:
        env = dict(os.environ if env is None else env)
        stt_provider = _provider(env.get("VOICE_STT_PROVIDER", ""), "VOICE_STT_PROVIDER")
        tts_provider = _provider(env.get("VOICE_TTS_PROVIDER", ""), "VOICE_TTS_PROVIDER")
        required = ["LIVEKIT_URL", "LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]
        if "gemini" in (stt_provider, tts_provider):
            required.append("GOOGLE_API_KEY")  # only Gemini speech needs it
        missing = [name for name in required if not env.get(name, "").strip()]
        if missing:
            # Names only: never echo values.
            raise ConfigError(f"Missing required environment variables: {', '.join(missing)}")
        api_url = env.get("FINTWIN_API_URL", "http://127.0.0.1:8081/api/v1").strip().rstrip("/")
        if not api_url.startswith(("http://", "https://")):
            raise ConfigError("FINTWIN_API_URL must be an http(s) URL ending in /api/v1")
        return cls(
            api_url=api_url,
            google_api_key=env.get("GOOGLE_API_KEY", "").strip(),
            agent_name=env.get("VOICE_AGENT_NAME", "").strip() or "fintwin-voice",
            language=env.get("VOICE_LANGUAGE", "").strip() or "en-IN",
            stt_model=env.get("VOICE_STT_MODEL", "").strip(),
            tts_models=_models(env.get("VOICE_TTS_MODELS", "")) or DEFAULT_TTS_MODELS,
            tts_provider=tts_provider,
            stt_provider=stt_provider,
            whisper_model=env.get("VOICE_WHISPER_MODEL", "").strip() or "base.en",
            idle_processes=_count(env, "VOICE_IDLE_PROCESSES", 1),
            tts_model_dir=env.get("VOICE_TTS_MODEL_DIR", "").strip(),
            request_timeout_seconds=_float(env, "VOICE_REQUEST_TIMEOUT_SECONDS", 25.0),
            user_away_seconds=_float(env, "VOICE_USER_AWAY_SECONDS", 30.0),
            health_port=_port(env, "VOICE_AGENT_PORT", 8090),
        )


def _float(env: dict[str, str], name: str, default: float) -> float:
    raw = env.get(name, "").strip()
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError as exc:
        raise ConfigError(f"{name} must be a number") from exc
    if value <= 0:
        raise ConfigError(f"{name} must be positive")
    return value


def _port(env: dict[str, str], name: str, default: int) -> int:
    raw = env.get(name, "").strip()
    if not raw:
        return default
    if not raw.isdigit() or not 0 < int(raw) < 65536:
        raise ConfigError(f"{name} must be a TCP port number")
    return int(raw)


def _models(raw: str) -> tuple[str, ...]:
    return tuple(dict.fromkeys(item.strip() for item in raw.split(",") if item.strip()))


def _count(env: dict[str, str], name: str, default: int) -> int:
    raw = env.get(name, "").strip()
    if not raw:
        return default
    if not raw.isdigit() or not 0 < int(raw) <= 16:
        raise ConfigError(f"{name} must be a whole number from 1 to 16")
    return int(raw)


PROVIDERS = ("local", "gemini")


def _provider(raw: str, name: str = "VOICE_TTS_PROVIDER") -> str:
    value = raw.strip().lower() or "local"
    if value not in PROVIDERS:
        raise ConfigError(f"{name} must be one of: {', '.join(PROVIDERS)}")
    return value
