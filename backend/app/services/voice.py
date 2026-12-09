"""Voice chat sessions: mint the LiveKit room token for one browser session.

The browser joins a fresh private LiveKit room with this token. The token also
carries an explicit agent dispatch, so LiveKit starts the FinTwin voice agent
(see ``voice-agent/``) in that room. The agent turns speech into questions,
asks the same ``/intelligence/chat`` endpoint the text chat uses, and speaks
the verified answer, so voice and text share one grounded engine.

The agent authenticates to the API with a short-lived token scoped to the chat
endpoint only (``VOICE_SCOPE``), passed in the dispatch metadata.

LiveKit access tokens are HS256 JWTs signed with the API secret; they are built
here directly (claims match the official ``livekit-api`` ``AccessToken``) to
keep the API image free of the LiveKit SDK.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
import uuid
from dataclasses import dataclass

from app.core.config import Settings
from app.core.security import VOICE_SCOPE, create_access_token
from app.models.user import User

#: Gemini TTS voices offered in the UI. Kept to a short, tested allowlist.
VOICES: dict[str, str] = {
    "Kore": "Firm",
    "Puck": "Upbeat",
    "Charon": "Informative",
    "Aoede": "Breezy",
}
DEFAULT_VOICE = "Kore"

#: How long the browser may use the token to (re)join. The live connection
#: outlives it; LiveKit refreshes the token for reconnects while connected.
JOIN_TOKEN_TTL_SECONDS = 10 * 60
#: Close the room this long after the last participant leaves.
ROOM_EMPTY_TIMEOUT_SECONDS = 30
ROOM_DEPARTURE_TIMEOUT_SECONDS = 20
#: Agent-token slack beyond the session cap, so a final answer still succeeds.
AGENT_TOKEN_SLACK_SECONDS = 120
METADATA_VERSION = 1


class VoiceNotConfigured(RuntimeError):
    pass


@dataclass(frozen=True)
class VoiceSession:
    server_url: str
    participant_token: str
    room_name: str
    identity: str
    voice: str
    expires_at: int
    max_session_seconds: int

    def as_dict(self) -> dict:
        return {
            "server_url": self.server_url,
            "participant_token": self.participant_token,
            "room_name": self.room_name,
            "identity": self.identity,
            "voice": self.voice,
            "expires_at": self.expires_at,
            "max_session_seconds": self.max_session_seconds,
        }


def voice_config(settings: Settings) -> dict:
    return {
        "enabled": settings.voice_enabled,
        "max_session_seconds": settings.voice_session_max_seconds,
        "voices": [{"id": key, "style": style} for key, style in VOICES.items()],
        "default_voice": DEFAULT_VOICE,
    }


def _first_name(user: User) -> str:
    name = (user.full_name or "").strip()
    return name.split()[0][:40] if name else ""


def create_voice_session(
    settings: Settings,
    user: User,
    *,
    voice: str | None = None,
    conversation_id: str | None = None,
    now: int | None = None,
) -> VoiceSession:
    if not settings.voice_enabled:
        raise VoiceNotConfigured("Voice chat is not configured on this server.")
    chosen_voice = voice if voice in VOICES else DEFAULT_VOICE
    issued = int(now if now is not None else time.time())
    max_seconds = max(60, settings.voice_session_max_seconds)
    room_name = f"fintwin-voice-{uuid.uuid4().hex}"
    identity = f"user-{user.id}"

    agent_metadata = {
        "v": METADATA_VERSION,
        "api_token": create_access_token(
            user.id, ttl_seconds=max_seconds + AGENT_TOKEN_SLACK_SECONDS, scope=VOICE_SCOPE
        ),
        "user_name": _first_name(user),
        "voice": chosen_voice,
        "conversation_id": conversation_id or None,
        "max_session_seconds": max_seconds,
    }
    claims = {
        "iss": settings.livekit_api_key,
        "sub": identity,
        "name": user.full_name or "You",
        "nbf": issued,
        "exp": issued + JOIN_TOKEN_TTL_SECONDS,
        "video": {
            "roomJoin": True,
            "room": room_name,
            "canPublish": True,
            "canSubscribe": True,
            "canPublishData": True,
            # The browser may only send its microphone: no camera or screen.
            "canPublishSources": ["microphone"],
        },
        "roomConfig": {
            "emptyTimeout": ROOM_EMPTY_TIMEOUT_SECONDS,
            "departureTimeout": ROOM_DEPARTURE_TIMEOUT_SECONDS,
            "maxParticipants": 2,
            "agents": [{"agentName": settings.voice_agent_name, "metadata": json.dumps(agent_metadata)}],
        },
    }
    return VoiceSession(
        server_url=settings.livekit_url.strip(),
        participant_token=_encode_hs256(claims, settings.livekit_api_secret),
        room_name=room_name,
        identity=identity,
        voice=chosen_voice,
        expires_at=claims["exp"],
        max_session_seconds=max_seconds,
    )


def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _encode_hs256(claims: dict, secret: str) -> str:
    header = _b64url(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    payload = _b64url(json.dumps(claims, separators=(",", ":")).encode())
    signing_input = f"{header}.{payload}".encode()
    signature = _b64url(hmac.new(secret.encode(), signing_input, hashlib.sha256).digest())
    return f"{header}.{payload}.{signature}"
