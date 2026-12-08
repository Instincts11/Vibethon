"""Production-only safety rails: secret key, demo impersonation, demo reset."""

from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.core.config import DEV_SECRET_KEY, Settings, get_settings

STRONG_SECRET = "x" * 48


def test_production_rejects_default_secret() -> None:
    with pytest.raises(ValidationError, match="SECRET_KEY"):
        Settings(app_env="production", secret_key=DEV_SECRET_KEY)


def test_production_rejects_short_secret() -> None:
    with pytest.raises(ValidationError, match="at least 32"):
        Settings(app_env="production", secret_key="short-but-not-default")


def test_production_accepts_strong_secret_and_dev_keeps_default() -> None:
    assert Settings(app_env="production", secret_key=STRONG_SECRET).is_production
    # Development may boot with the built-in key (local .env files may override it).
    assert Settings.model_fields["secret_key"].default == DEV_SECRET_KEY
    assert not Settings(app_env="development", secret_key=DEV_SECRET_KEY).is_production


@pytest.fixture
def production(monkeypatch: pytest.MonkeyPatch):
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("SECRET_KEY", STRONG_SECRET)
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def test_demo_reset_blocked_in_production(production) -> None:  # noqa: ARG001
    from fastapi.testclient import TestClient

    from app.main import app

    with TestClient(app) as client:
        response = client.post("/api/v1/demo/seed?force=true")
    assert response.status_code == 403
    assert response.json()["error"]["message"] == "Resetting demo data is disabled in production."


def test_demo_header_ignored_in_production(production) -> None:  # noqa: ARG001
    from types import SimpleNamespace

    from app.core import dependencies

    seen: list[str] = []

    class FakeQuery:
        def options(self, *_a):
            return self

        def filter(self, clause):
            seen.append(str(clause.right.value))
            return self

        def one_or_none(self):
            return SimpleNamespace(id="demo")

    db = SimpleNamespace(query=lambda *_a: FakeQuery())
    dependencies.get_current_user(db=db, authorization=None, x_demo_user="someone_else")
    assert seen == [get_settings().demo_user_external_id]


def test_settings_errors_never_echo_secret_values() -> None:
    with pytest.raises(ValidationError) as caught:
        Settings(app_env="production", secret_key="short", openai_api_key="sk-live-should-not-leak")
    assert "sk-live-should-not-leak" not in str(caught.value)
