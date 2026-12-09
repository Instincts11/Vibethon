"""The per-session settings the API puts in the agent dispatch metadata."""

from __future__ import annotations

import json
from dataclasses import dataclass

SUPPORTED_VERSION = 1
VOICES = ("Kore", "Puck", "Charon", "Aoede")
DEFAULT_VOICE = "Kore"
MIN_SESSION_SECONDS = 60
MAX_SESSION_SECONDS = 60 * 60


class MetadataError(ValueError):
    pass


@dataclass(frozen=True)
class SessionMeta:
    api_token: str
    user_name: str
    voice: str
    conversation_id: str | None
    max_session_seconds: int


def parse_metadata(raw: str | None) -> SessionMeta:
    """Validate dispatch metadata. Raises ``MetadataError`` (message never includes the token)."""
    if not raw:
        raise MetadataError("dispatch metadata is empty; start sessions through POST /api/v1/voice/session")
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise MetadataError("dispatch metadata is not JSON") from exc
    if not isinstance(data, dict):
        raise MetadataError("dispatch metadata must be an object")
    if data.get("v") != SUPPORTED_VERSION:
        raise MetadataError(f"unsupported metadata version {data.get('v')!r}")
    token = data.get("api_token")
    if not isinstance(token, str) or token.count(".") != 2:
        raise MetadataError("dispatch metadata has no valid api_token")

    voice = data.get("voice")
    name = data.get("user_name")
    conversation = data.get("conversation_id")
    try:
        seconds = int(data.get("max_session_seconds") or 900)
    except (TypeError, ValueError):
        seconds = 900
    return SessionMeta(
        api_token=token,
        user_name=name.strip()[:40] if isinstance(name, str) else "",
        voice=voice if voice in VOICES else DEFAULT_VOICE,
        conversation_id=conversation if isinstance(conversation, str) and conversation else None,
        max_session_seconds=min(max(seconds, MIN_SESSION_SECONDS), MAX_SESSION_SECONDS),
    )
