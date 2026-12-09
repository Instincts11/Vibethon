"""Each reply is ONE TTS request, and a quota error falls through to the next model."""

import os

for name, value in {
    "LIVEKIT_URL": "wss://t",
    "LIVEKIT_API_KEY": "k",
    "LIVEKIT_API_SECRET": "s",
    "GOOGLE_API_KEY": "g",
}.items():
    os.environ.setdefault(name, value)

import agent  # noqa: E402
from livekit.agents import APIStatusError, tts  # noqa: E402
from livekit.agents.utils import shortuuid  # noqa: E402

RATE = 24000


class FakeTTS(tts.TTS):
    def __init__(self, name: str, fail_with: int | None = None) -> None:
        super().__init__(capabilities=tts.TTSCapabilities(streaming=False), sample_rate=RATE, num_channels=1)
        self.name = name
        self.fail_with = fail_with
        self.requests: list[str] = []

    @property
    def model(self) -> str:
        return self.name

    def synthesize(
        self,
        text,
        *,
        conn_options=agent.tts.tts.DEFAULT_API_CONNECT_OPTIONS if hasattr(agent.tts, "tts") else None,
    ):
        from livekit.agents.types import DEFAULT_API_CONNECT_OPTIONS

        return FakeStream(tts=self, input_text=text, conn_options=conn_options or DEFAULT_API_CONNECT_OPTIONS)


class FakeStream(tts.ChunkedStream):
    async def _run(self, output_emitter) -> None:
        self._tts.requests.append(self._input_text)
        if self._tts.fail_with:
            raise APIStatusError("quota exceeded", status_code=self._tts.fail_with, retryable=True)
        output_emitter.initialize(
            request_id=shortuuid(), sample_rate=RATE, num_channels=1, mime_type="audio/pcm"
        )
        output_emitter.push(b"\x00\x00" * (RATE // 10))
        output_emitter.flush()


REPLY = "You spent ₹18,969 on food last month. That is 43.7% of your spending. Swiggy was the top merchant."


async def _speak(engine: tts.TTS, text: str) -> int:
    frames = 0
    stream = engine.stream()
    stream.push_text(text)
    stream.end_input()
    async for _event in stream:
        frames += 1
    await stream.aclose()
    return frames


async def test_a_multi_sentence_reply_is_one_request() -> None:
    primary = FakeTTS("primary")
    frames = await _speak(agent.wrap_tts([primary]), REPLY)
    assert frames > 0
    assert len(primary.requests) == 1
    assert " ".join(primary.requests[0].split()) == REPLY  # whole reply; spacing aside


async def test_quota_error_falls_through_to_the_next_model_without_retrying() -> None:
    exhausted, backup = FakeTTS("exhausted", fail_with=429), FakeTTS("backup")
    frames = await _speak(agent.wrap_tts([exhausted, backup]), REPLY)
    assert frames > 0
    # One attempt, plus at most LiveKit's single background recovery probe;
    # never the default 2 retries per model on a spent quota.
    assert 1 <= len(exhausted.requests) <= 2
    assert len(backup.requests) == 1


def test_quota_errors_are_recognised_through_wrappers() -> None:
    inner = APIStatusError("gemini tts: client error", status_code=429, retryable=True)
    outer = RuntimeError("all TTS failed")
    outer.__cause__ = inner
    assert agent._is_quota_error(outer)
    assert not agent._is_quota_error(RuntimeError("socket closed"))


async def test_quota_watch_sees_the_429_the_fallback_error_hides() -> None:
    watch = agent.QuotaWatch()
    exhausted, backup = FakeTTS("exhausted", fail_with=429), FakeTTS("backup")
    await _speak(agent.wrap_tts([exhausted, backup], watch), REPLY)
    assert watch.quota_hit


async def test_quota_watch_stays_clear_when_speech_works() -> None:
    watch = agent.QuotaWatch()
    await _speak(agent.wrap_tts([FakeTTS("primary")], watch), REPLY)
    assert not watch.quota_hit
