import json

import pytest

from fintwin_voice.session_meta import MAX_SESSION_SECONDS, MetadataError, parse_metadata

TOKEN = "aaa.bbb.ccc"


def _meta(**overrides) -> str:
    data = {
        "v": 1,
        "api_token": TOKEN,
        "user_name": "Asha",
        "voice": "Puck",
        "conversation_id": "c1",
        "max_session_seconds": 600,
    }
    data.update(overrides)
    return json.dumps(data)


def test_valid_metadata() -> None:
    meta = parse_metadata(_meta())
    assert (meta.api_token, meta.user_name, meta.voice, meta.conversation_id, meta.max_session_seconds) == (
        TOKEN,
        "Asha",
        "Puck",
        "c1",
        600,
    )


@pytest.mark.parametrize(
    "raw", [None, "", "not json", "[]", _meta(v=2), _meta(api_token=""), _meta(api_token="nodots")]
)
def test_invalid_metadata_is_rejected(raw) -> None:
    with pytest.raises(MetadataError) as info:
        parse_metadata(raw)
    assert TOKEN not in str(info.value)


def test_untrusted_fields_are_sanitised() -> None:
    meta = parse_metadata(
        _meta(voice="Hacker", user_name="x" * 200, conversation_id=5, max_session_seconds="lots")
    )
    assert meta.voice == "Kore"
    assert len(meta.user_name) == 40
    assert meta.conversation_id is None
    assert meta.max_session_seconds == 900


def test_session_length_is_clamped() -> None:
    assert parse_metadata(_meta(max_session_seconds=5)).max_session_seconds == 60
    assert parse_metadata(_meta(max_session_seconds=10**9)).max_session_seconds == MAX_SESSION_SECONDS
