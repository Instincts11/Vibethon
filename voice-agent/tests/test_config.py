import pytest

from fintwin_voice.config import AgentConfig, ConfigError

BASE = {
    "LIVEKIT_URL": "wss://x.livekit.cloud",
    "LIVEKIT_API_KEY": "key",
    "LIVEKIT_API_SECRET": "secret-value",
    "GOOGLE_API_KEY": "google-secret",
}


def test_defaults() -> None:
    cfg = AgentConfig.from_env(BASE)
    assert cfg.api_url == "http://127.0.0.1:8081/api/v1"
    assert cfg.agent_name == "fintwin-voice"
    assert cfg.language == "en-IN"
    assert cfg.health_port == 8090  # never LiveKit's 8081, which is the API's port


def test_missing_values_are_named_but_never_echoed() -> None:
    with pytest.raises(ConfigError) as info:
        AgentConfig.from_env(
            {**BASE, "GOOGLE_API_KEY": " ", "LIVEKIT_API_SECRET": "", "VOICE_STT_PROVIDER": "gemini"}
        )
    message = str(info.value)
    assert "GOOGLE_API_KEY" in message and "LIVEKIT_API_SECRET" in message
    assert "secret-value" not in message


def test_local_speech_needs_no_google_key() -> None:
    cfg = AgentConfig.from_env({k: v for k, v in BASE.items() if k != "GOOGLE_API_KEY"})
    assert (cfg.stt_provider, cfg.tts_provider, cfg.uses_gemini) == ("local", "local", False)
    assert cfg.whisper_model == "base.en"
    assert cfg.idle_processes == 1
    assert AgentConfig.from_env({**BASE, "VOICE_IDLE_PROCESSES": "2"}).idle_processes == 2
    with pytest.raises(ConfigError, match="VOICE_IDLE_PROCESSES"):
        AgentConfig.from_env({**BASE, "VOICE_IDLE_PROCESSES": "0"})
    with pytest.raises(ConfigError, match="GOOGLE_API_KEY"):
        AgentConfig.from_env(
            {**{k: v for k, v in BASE.items() if k != "GOOGLE_API_KEY"}, "VOICE_TTS_PROVIDER": "gemini"}
        )
    with pytest.raises(ConfigError, match="VOICE_STT_PROVIDER"):
        AgentConfig.from_env({**BASE, "VOICE_STT_PROVIDER": "azure"})


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("FINTWIN_API_URL", "ftp://x"),
        ("VOICE_USER_AWAY_SECONDS", "-1"),
        ("VOICE_REQUEST_TIMEOUT_SECONDS", "abc"),
        ("VOICE_AGENT_PORT", "99999"),
        ("VOICE_AGENT_PORT", "http"),
    ],
)
def test_bad_values_are_rejected(name: str, value: str) -> None:
    with pytest.raises(ConfigError):
        AgentConfig.from_env({**BASE, name: value})


def test_api_url_trailing_slash_is_trimmed() -> None:
    assert (
        AgentConfig.from_env({**BASE, "FINTWIN_API_URL": "https://api.example.com/api/v1/"}).api_url
        == "https://api.example.com/api/v1"
    )


def test_genai_api_version_defaults_to_v1beta_but_respects_overrides(monkeypatch: pytest.MonkeyPatch) -> None:
    from fintwin_voice.config import apply_runtime_defaults

    monkeypatch.delenv("GOOGLE_GENAI_API_VERSION", raising=False)
    apply_runtime_defaults()
    import os

    assert os.environ["GOOGLE_GENAI_API_VERSION"] == "v1beta"
    monkeypatch.setenv("GOOGLE_GENAI_API_VERSION", "v1alpha")
    apply_runtime_defaults()
    assert os.environ["GOOGLE_GENAI_API_VERSION"] == "v1alpha"
