from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_SECRET_KEY = "dev-only-change-me"  # noqa: S105 - placeholder; production refuses to boot with it
MIN_PRODUCTION_SECRET_LENGTH = 32


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        # Never echo setting values (API keys, SECRET_KEY) in validation errors/logs.
        hide_input_in_errors=True,
    )

    app_name: str = "FinTwin AI"
    app_env: str = "development"
    secret_key: str = DEV_SECRET_KEY
    database_url: str = "sqlite:///./fintwin.db"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    auth_mode: str = "demo"
    clerk_jwks_url: str = ""
    clerk_issuer: str = ""
    default_currency: str = "INR"
    default_timezone: str = "Asia/Kolkata"
    financial_year_start_month: int = 4
    demo_user_external_id: str = "user_demo_priya"
    ai_provider: str = "none"
    groq_api_key: str = ""
    gemini_api_key: str = ""
    openai_api_key: str = ""
    anthropic_api_key: str = ""
    rate_limit_window_seconds: int = 60
    rate_limit_auth: int = 30
    rate_limit_financial: int = 60
    rate_limit_ai: int = 40
    rate_limit_general: int = 120
    redis_url: str = ""
    # Comma-separated emails that can read and answer all user feedback.
    admin_emails: str = ""
    feedback_threads_per_hour: int = 5
    feedback_messages_per_hour: int = 30

    # Security
    max_request_bytes: int = 5 * 1024 * 1024  # 5 MiB (CSV uploads included)
    login_max_failures: int = 5
    login_lockout_seconds: int = 300

    # AI copilot (optional LLM narration over deterministic facts)
    ai_model: str = ""
    ai_timeout_seconds: float = 12.0
    ai_max_output_tokens: int = 400
    ai_input_cost_per_1k: float = 0.0
    ai_output_cost_per_1k: float = 0.0

    # Voice chat (LiveKit). The API only mints room tokens; the speech side runs
    # in the separate voice-agent worker. Voice is offered when all three are set.
    livekit_url: str = ""
    livekit_api_key: str = ""
    livekit_api_secret: str = ""
    voice_agent_name: str = "fintwin-voice"
    voice_session_max_seconds: int = 15 * 60
    rate_limit_voice: int = 10

    # Background jobs
    job_workers: int = 1
    job_max_attempts: int = 3

    # Observability
    log_format: str = "json"
    log_level: str = "INFO"
    metrics_token: str = ""

    @property
    def is_production(self) -> bool:
        return self.app_env.strip().lower() == "production"

    @model_validator(mode="after")
    def _require_real_secret_in_production(self) -> "Settings":
        """Refuse to boot production with the published dev key: tokens would be forgeable."""
        if self.is_production and (
            self.secret_key == DEV_SECRET_KEY or len(self.secret_key) < MIN_PRODUCTION_SECRET_LENGTH
        ):
            raise ValueError(
                f"SECRET_KEY must be set to a random value of at least {MIN_PRODUCTION_SECRET_LENGTH} characters when APP_ENV=production."
            )
        return self

    @property
    def voice_enabled(self) -> bool:
        return bool(
            self.livekit_url.strip() and self.livekit_api_key.strip() and self.livekit_api_secret.strip()
        )

    @property
    def admin_email_set(self) -> set[str]:
        return {item.strip().lower() for item in self.admin_emails.split(",") if item.strip()}

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
