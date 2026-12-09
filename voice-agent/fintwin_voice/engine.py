"""Client for FinTwin's verified chat engine (``POST /intelligence/chat``).

The voice agent never computes or generates figures itself: every question goes
to the same endpoint the text chat uses, where numbers come from deterministic
ledger maths and any LLM wording is checked figure by figure.
"""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass
from enum import Enum

import httpx

logger = logging.getLogger("fintwin.voice.engine")

MAX_QUESTION_CHARS = 2000


class ErrorKind(str, Enum):
    AUTH = "auth"
    RATE_LIMITED = "rate_limited"
    UNAVAILABLE = "unavailable"
    BAD_REQUEST = "bad_request"


SPOKEN_ERRORS = {
    ErrorKind.AUTH: "This voice session has expired. Please start voice chat again.",
    ErrorKind.RATE_LIMITED: "You're asking faster than I can keep up. Please wait a few seconds and ask again.",
    ErrorKind.UNAVAILABLE: "I couldn't reach your financial records just now. Please try that again in a moment.",
    ErrorKind.BAD_REQUEST: "Sorry, I couldn't use that question. Could you say it another way?",
}


class EngineError(Exception):
    def __init__(self, kind: ErrorKind, detail: str = "", retry_after: int | None = None) -> None:
        super().__init__(f"{kind.value}: {detail}" if detail else kind.value)
        self.kind = kind
        self.detail = detail
        self.retry_after = retry_after

    @property
    def spoken(self) -> str:
        if self.kind is ErrorKind.RATE_LIMITED and self.retry_after:
            return f"You're asking faster than I can keep up. Please try again in {self.retry_after} seconds."
        return SPOKEN_ERRORS[self.kind]

    @property
    def ends_session(self) -> bool:
        return self.kind is ErrorKind.AUTH


@dataclass
class Answer:
    question: str
    payload: dict

    @property
    def text(self) -> str:
        return str(self.payload.get("answer") or "")

    @property
    def conversation_id(self) -> str | None:
        value = self.payload.get("conversation_id")
        return value if isinstance(value, str) else None


class FinTwinClient:
    def __init__(
        self,
        api_url: str,
        token: str,
        *,
        timeout: float = 25.0,
        http: httpx.AsyncClient | None = None,
    ) -> None:
        self._url = f"{api_url.rstrip('/')}/intelligence/chat"
        self._headers = {"Authorization": f"Bearer {token}", "X-Client": "fintwin-voice-agent"}
        self._timeout = timeout
        self._http = http or httpx.AsyncClient(timeout=timeout)
        self._owns_http = http is None

    async def aclose(self) -> None:
        if self._owns_http:
            await self._http.aclose()

    async def ask(self, question: str, conversation_id: str | None = None) -> Answer:
        question = (question or "").strip()[:MAX_QUESTION_CHARS]
        if len(question) < 2:
            raise EngineError(ErrorKind.BAD_REQUEST, "question too short")
        body = {"question": question, "conversation_id": conversation_id}
        # Retry only when the request never reached the API (connect failure):
        # the endpoint records the conversation, so a timed-out request may
        # have been processed and must not be sent twice.
        for attempt in range(2):
            try:
                response = await self._http.post(
                    self._url, json=body, headers=self._headers, timeout=self._timeout
                )
                break
            except httpx.ConnectError as exc:
                if attempt == 0:
                    await asyncio.sleep(0.4)
                    continue
                raise EngineError(ErrorKind.UNAVAILABLE, "connect failed") from exc
            except httpx.TimeoutException as exc:
                raise EngineError(ErrorKind.UNAVAILABLE, "timed out") from exc
            except httpx.HTTPError as exc:
                raise EngineError(ErrorKind.UNAVAILABLE, type(exc).__name__) from exc
        return Answer(question=question, payload=_parse(response))


def _parse(response: httpx.Response) -> dict:
    status = response.status_code
    if status in (401, 403):
        raise EngineError(ErrorKind.AUTH, f"HTTP {status}")
    if status == 429:
        retry = response.headers.get("Retry-After", "")
        raise EngineError(ErrorKind.RATE_LIMITED, "HTTP 429", int(retry) if retry.isdigit() else None)
    if status in (400, 404, 413, 422):
        raise EngineError(ErrorKind.BAD_REQUEST, f"HTTP {status}")
    if status >= 400:
        raise EngineError(ErrorKind.UNAVAILABLE, f"HTTP {status}")
    try:
        payload = response.json()
    except ValueError as exc:
        raise EngineError(ErrorKind.UNAVAILABLE, "response was not JSON") from exc
    if (
        not isinstance(payload, dict)
        or not isinstance(payload.get("answer"), str)
        or not payload["answer"].strip()
    ):
        raise EngineError(ErrorKind.UNAVAILABLE, "response had no answer")
    return payload


# Engine replies that are not an answer from the user's data.
REFUSAL_INTENTS = {"out_of_scope": "out_of_scope", "safety_block": "blocked"}


def refusal_kind(answer: Answer) -> str | None:
    """'out_of_scope' or 'blocked' when the engine declined the question, else None."""
    intent = answer.payload.get("intent")
    if intent in REFUSAL_INTENTS:
        return REFUSAL_INTENTS[intent]
    mode = (
        (answer.payload.get("ai") or {}).get("mode") if isinstance(answer.payload.get("ai"), dict) else None
    )
    if mode in ("out_of_scope", "blocked"):
        return "out_of_scope" if mode == "out_of_scope" else "blocked"
    return None


def notice_payload(kind: str, heard: str, message: str, code: str | None = None) -> dict:
    """A turn that is NOT added to the chat: shown briefly in the voice bar only.

    kind: smalltalk | unclear | out_of_scope | blocked | error
    """
    event = {"type": "notice", "kind": kind, "heard": heard, "message": message}
    if code:
        event["code"] = code
    return event


def ui_payload(answer: Answer) -> dict:
    """The slice of the engine response the chat UI renders (kept small for the data channel)."""
    payload = answer.payload
    insights = payload.get("insights") if isinstance(payload.get("insights"), list) else []
    return {
        "type": "answer",
        "question": answer.question,
        "answer": answer.text,
        "intent": payload.get("intent"),
        "insights": [str(item) for item in insights[:5]],
        "ai": payload.get("ai"),
        "conversation_id": answer.conversation_id,
    }
