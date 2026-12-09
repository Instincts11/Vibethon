from fintwin_voice import native_compat

native_compat.install()

from livekit.agents import llm  # noqa: E402

from fintwin_voice.llm_adapter import FinTwinLLM, last_user_text  # noqa: E402


def _ctx(*turns: tuple[str, str]) -> llm.ChatContext:
    ctx = llm.ChatContext.empty()
    for role, text in turns:
        ctx.add_message(role=role, content=text)
    return ctx


def test_last_user_text_picks_the_latest_user_turn() -> None:
    ctx = _ctx(("assistant", "Hi"), ("user", "first"), ("assistant", "answer"), ("user", " second "))
    assert last_user_text(ctx) == "second"
    assert last_user_text(_ctx(("assistant", "Hi"))) == ""


async def test_stream_yields_exactly_the_engine_reply() -> None:
    asked = []

    async def responder(question: str) -> str:
        asked.append(question)
        return "You saved ₹8,200 last month."

    model = FinTwinLLM(responder)
    assert (model.model, model.provider) == ("fintwin-verified-engine", "fintwin")
    text = ""
    async with model.chat(chat_ctx=_ctx(("user", "How much did I save?"))) as stream:
        async for chunk in stream:
            text += chunk.delta.content if chunk.delta and chunk.delta.content else ""
    assert asked == ["How much did I save?"]
    assert text == "You saved ₹8,200 last month."
