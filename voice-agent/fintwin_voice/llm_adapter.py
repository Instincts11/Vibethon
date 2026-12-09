"""An ``llm.LLM`` whose "model" is FinTwin's verified chat engine.

LiveKit's voice pipeline is STT -> LLM -> TTS. Plugging the FinTwin engine in
as the LLM node means the voice path has no free-form model that could invent
a balance: the reply is exactly the engine's checked answer, made speakable.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

from livekit.agents import llm, utils
from livekit.agents.types import DEFAULT_API_CONNECT_OPTIONS, NOT_GIVEN, APIConnectOptions, NotGivenOr

Responder = Callable[[str], Awaitable[str]]


def last_user_text(chat_ctx: llm.ChatContext) -> str:
    for item in reversed(chat_ctx.items):
        if isinstance(item, llm.ChatMessage) and item.role == "user":
            return (item.text_content or "").strip()
    return ""


class FinTwinLLM(llm.LLM):
    def __init__(self, responder: Responder) -> None:
        super().__init__()
        self._responder = responder

    @property
    def model(self) -> str:
        return "fintwin-verified-engine"

    @property
    def provider(self) -> str:
        return "fintwin"

    def chat(
        self,
        *,
        chat_ctx: llm.ChatContext,
        tools: list[llm.Tool] | None = None,
        conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS,
        parallel_tool_calls: NotGivenOr[bool] = NOT_GIVEN,
        tool_choice: NotGivenOr[llm.ToolChoice] = NOT_GIVEN,
        extra_kwargs: NotGivenOr[dict[str, Any]] = NOT_GIVEN,
    ) -> FinTwinStream:
        # No framework retries: the responder handles its own (safe) retry and
        # always returns something speakable instead of raising.
        options = APIConnectOptions(
            max_retry=0, retry_interval=conn_options.retry_interval, timeout=conn_options.timeout
        )
        return FinTwinStream(self, chat_ctx=chat_ctx, tools=tools or [], conn_options=options)


class FinTwinStream(llm.LLMStream):
    _llm: FinTwinLLM

    async def _run(self) -> None:
        question = last_user_text(self._chat_ctx)
        reply = await self._llm._responder(question)
        if reply:
            self._event_ch.send_nowait(
                llm.ChatChunk(
                    id=utils.shortuuid("ft_"), delta=llm.ChoiceDelta(role="assistant", content=reply)
                )
            )
