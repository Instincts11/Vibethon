"""Voice chat: LiveKit token minting, agent dispatch, and the agent's scoped token."""

import base64
import hashlib
import hmac
import json
import time
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.core.security import VOICE_SCOPE, TokenError, create_access_token, decode_access_claims
from app.database.session import Base, get_db
from app.main import app
from app.models.user import User
from app.services import voice as voice_service

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, future=True)
LK_KEY = "APItestkey"
LK_SECRET = "s" * 40


def _db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture()
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with TestingSession() as db:
        db.add(User(id="u-asha", email="asha@example.com", full_name="Asha Rao", external_id="ext-asha"))
        db.commit()
    settings = get_settings()
    monkeypatch.setattr(settings, "livekit_url", "wss://example.livekit.cloud")
    monkeypatch.setattr(settings, "livekit_api_key", LK_KEY)
    monkeypatch.setattr(settings, "livekit_api_secret", LK_SECRET)
    monkeypatch.setattr(settings, "ai_provider", "none")
    app.dependency_overrides[get_db] = _db
    limiter.reset()
    yield TestClient(app)
    app.dependency_overrides.clear()
    limiter.reset()


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _verify_livekit_jwt(token: str, secret: str) -> dict:
    header, payload, signature = token.split(".")
    expected = (
        base64.urlsafe_b64encode(
            hmac.new(secret.encode(), f"{header}.{payload}".encode(), hashlib.sha256).digest()
        )
        .rstrip(b"=")
        .decode()
    )
    assert hmac.compare_digest(expected, signature), "LiveKit token signature is wrong"
    assert json.loads(base64.urlsafe_b64decode(header + "=" * (-len(header) % 4)))["alg"] == "HS256"
    return json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))


def test_config_reports_disabled_without_livekit(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "livekit_api_secret", "")
    body = client.get("/api/v1/voice/config").json()
    assert body["enabled"] is False
    assert {v["id"] for v in body["voices"]} == set(voice_service.VOICES)


def test_session_is_503_when_not_configured(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "livekit_url", "  ")
    response = client.post("/api/v1/voice/session", json={}, headers=_auth(create_access_token("u-asha")))
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "voice_not_configured"


def test_session_requires_sign_in(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(get_settings(), "auth_mode", "clerk")
    assert client.post("/api/v1/voice/session", json={}).status_code == 401


def test_session_token_grants_one_private_room_with_the_agent(client: TestClient) -> None:
    response = client.post(
        "/api/v1/voice/session",
        json={"voice": "Puck", "conversation_id": "conv-1"},
        headers=_auth(create_access_token("u-asha")),
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["server_url"] == "wss://example.livekit.cloud"
    assert body["voice"] == "Puck"
    claims = _verify_livekit_jwt(body["participant_token"], LK_SECRET)

    assert claims["iss"] == LK_KEY
    assert claims["sub"] == body["identity"] == "user-u-asha"
    assert claims["name"] == "Asha Rao"
    assert 0 < claims["exp"] - time.time() <= voice_service.JOIN_TOKEN_TTL_SECONDS
    video = claims["video"]
    assert video["roomJoin"] is True and video["room"] == body["room_name"]
    assert body["room_name"].startswith("fintwin-voice-")
    assert video["canPublishSources"] == ["microphone"]
    room = claims["roomConfig"]
    assert room["maxParticipants"] == 2
    [dispatch] = room["agents"]
    assert dispatch["agentName"] == get_settings().voice_agent_name

    metadata = json.loads(dispatch["metadata"])
    assert metadata["v"] == voice_service.METADATA_VERSION
    assert metadata["user_name"] == "Asha"
    assert metadata["voice"] == "Puck"
    assert metadata["conversation_id"] == "conv-1"
    agent_claims = decode_access_claims(metadata["api_token"])
    assert agent_claims["sub"] == "u-asha"
    assert agent_claims["scp"] == VOICE_SCOPE
    # Short-lived: the session cap plus a little slack, never the 7-day session TTL.
    assert (
        agent_claims["exp"] - time.time()
        <= get_settings().voice_session_max_seconds + voice_service.AGENT_TOKEN_SLACK_SECONDS
    )


def test_each_session_gets_a_fresh_room(client: TestClient) -> None:
    token = create_access_token("u-asha")
    rooms = {
        client.post("/api/v1/voice/session", json={}, headers=_auth(token)).json()["room_name"]
        for _ in range(3)
    }
    assert len(rooms) == 3


def test_unknown_voice_falls_back_to_default(client: TestClient) -> None:
    body = client.post(
        "/api/v1/voice/session", json={"voice": "Evil<script>"}, headers=_auth(create_access_token("u-asha"))
    ).json()
    assert body["voice"] == voice_service.DEFAULT_VOICE


def test_voice_scoped_token_can_only_ask_the_copilot(client: TestClient) -> None:
    agent_token = create_access_token("u-asha", ttl_seconds=60, scope=VOICE_SCOPE)
    asked = client.post(
        "/api/v1/intelligence/chat",
        json={"question": "How much did I save last month?"},
        headers=_auth(agent_token),
    )
    assert asked.status_code == 200, asked.text
    assert asked.json()["answer"]
    # Everything else refuses it, including minting more voice sessions.
    assert client.get("/api/v1/users/me", headers=_auth(agent_token)).status_code == 403
    assert client.post("/api/v1/voice/session", json={}, headers=_auth(agent_token)).status_code == 403
    assert client.get("/api/v1/financial-data/overview", headers=_auth(agent_token)).status_code == 403


def test_full_session_token_still_works_everywhere(client: TestClient) -> None:
    token = create_access_token("u-asha")
    assert client.get("/api/v1/users/me", headers=_auth(token)).status_code == 200


def test_expired_agent_token_is_rejected() -> None:
    expired = create_access_token("u-asha", ttl_seconds=-5, scope=VOICE_SCOPE)
    with pytest.raises(TokenError):
        decode_access_claims(expired)


def test_voice_sessions_have_their_own_rate_limit(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_voice", 2)
    token = create_access_token("u-asha")
    codes = [
        client.post("/api/v1/voice/session", json={}, headers=_auth(token)).status_code for _ in range(3)
    ]
    assert codes == [200, 200, 429]


def test_rate_limit_is_per_account_not_per_ip(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    """The voice agent sends every user's questions from one IP; users must not throttle each other."""
    monkeypatch.setattr(get_settings(), "rate_limit_voice", 1)
    with TestingSession() as db:
        db.add(User(id="u-ben", email="ben@example.com", full_name="Ben", external_id="ext-ben"))
        db.commit()
    first = client.post("/api/v1/voice/session", json={}, headers=_auth(create_access_token("u-asha")))
    second = client.post("/api/v1/voice/session", json={}, headers=_auth(create_access_token("u-ben")))
    assert (first.status_code, second.status_code) == (200, 200)


def test_forged_token_does_not_get_its_own_bucket(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(get_settings(), "rate_limit_voice", 1)
    forged = create_access_token("u-asha") + "x"
    codes = [
        client.post("/api/v1/voice/session", json={}, headers=_auth(forged + str(i))).status_code
        for i in range(2)
    ]
    # Invalid tokens share the caller's IP bucket, so rotating junk tokens can't dodge the limit.
    assert codes[1] == 429
