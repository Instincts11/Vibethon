import json

import httpx
import pytest

from fintwin_voice.engine import EngineError, ErrorKind, FinTwinClient, ui_payload

API = "http://api.test/api/v1"


def _client(handler) -> FinTwinClient:
    return FinTwinClient(
        API, "tok.en.sig", timeout=2, http=httpx.AsyncClient(transport=httpx.MockTransport(handler))
    )


async def test_ask_sends_question_token_and_conversation() -> None:
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["url"] = str(request.url)
        seen["auth"] = request.headers["Authorization"]
        seen["body"] = json.loads(request.content)
        return httpx.Response(
            200,
            json={
                "answer": "You saved ₹8,200.",
                "conversation_id": "c2",
                "insights": ["a"] * 9,
                "ai": {"mode": "deterministic"},
                "intent": "cash_flow",
            },
        )

    answer = await _client(handler).ask("  How much did I save?  ", "c1")
    assert seen == {
        "url": f"{API}/intelligence/chat",
        "auth": "Bearer tok.en.sig",
        "body": {"question": "How much did I save?", "conversation_id": "c1"},
    }
    assert answer.text == "You saved ₹8,200." and answer.conversation_id == "c2"
    ui = ui_payload(answer)
    assert ui["type"] == "answer" and len(ui["insights"]) == 5 and ui["question"] == "How much did I save?"


@pytest.mark.parametrize(
    ("status", "headers", "kind", "ends"),
    [
        (401, {}, ErrorKind.AUTH, True),
        (403, {}, ErrorKind.AUTH, True),
        (429, {"Retry-After": "7"}, ErrorKind.RATE_LIMITED, False),
        (422, {}, ErrorKind.BAD_REQUEST, False),
        (500, {}, ErrorKind.UNAVAILABLE, False),
        (503, {}, ErrorKind.UNAVAILABLE, False),
    ],
)
async def test_http_errors_map_to_spoken_messages(status, headers, kind, ends) -> None:
    with pytest.raises(EngineError) as info:
        await _client(lambda r: httpx.Response(status, headers=headers, json={})).ask("question?")
    assert info.value.kind is kind
    assert info.value.ends_session is ends
    assert info.value.spoken
    if kind is ErrorKind.RATE_LIMITED:
        assert "7 seconds" in info.value.spoken


@pytest.mark.parametrize("body", [b"<html>", b"{}", b'{"answer": "  "}', b"[]"])
async def test_malformed_success_is_unavailable(body) -> None:
    with pytest.raises(EngineError) as info:
        await _client(lambda r: httpx.Response(200, content=body)).ask("question?")
    assert info.value.kind is ErrorKind.UNAVAILABLE


async def test_connect_error_is_retried_once_then_succeeds() -> None:
    calls = []

    def handler(request):
        calls.append(1)
        if len(calls) == 1:
            raise httpx.ConnectError("refused")
        return httpx.Response(200, json={"answer": "ok"})

    assert (await _client(handler).ask("question?")).text == "ok"
    assert len(calls) == 2


async def test_timeout_is_not_retried() -> None:
    """The API records the conversation: a timed-out request may have run, so never resend it."""
    calls = []

    def handler(request):
        calls.append(1)
        raise httpx.ReadTimeout("slow")

    with pytest.raises(EngineError) as info:
        await _client(handler).ask("question?")
    assert info.value.kind is ErrorKind.UNAVAILABLE and len(calls) == 1


async def test_too_short_question_never_hits_the_api() -> None:
    def handler(request):
        raise AssertionError("should not be called")

    with pytest.raises(EngineError) as info:
        await _client(handler).ask(" a ")
    assert info.value.kind is ErrorKind.BAD_REQUEST


def test_refusals_are_recognised_by_intent_or_mode() -> None:
    from fintwin_voice.engine import Answer, refusal_kind

    assert refusal_kind(Answer("q", {"intent": "out_of_scope", "answer": "x"})) == "out_of_scope"
    assert refusal_kind(Answer("q", {"intent": "safety_block", "answer": "x"})) == "blocked"
    assert refusal_kind(Answer("q", {"intent": "x", "ai": {"mode": "out_of_scope"}})) == "out_of_scope"
    assert refusal_kind(Answer("q", {"intent": "spending_analysis", "ai": {"mode": "llm"}})) is None
    assert refusal_kind(Answer("q", {"intent": "spending_analysis", "ai": "garbage"})) is None


def test_notice_payload_shape() -> None:
    from fintwin_voice.engine import notice_payload

    assert notice_payload("unclear", "the", "Sorry") == {
        "type": "notice",
        "kind": "unclear",
        "heard": "the",
        "message": "Sorry",
    }
    assert notice_payload("error", "q", "m", "unavailable")["code"] == "unavailable"
