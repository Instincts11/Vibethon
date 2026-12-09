"""A LiveKit flush (user stopped talking) must make Gemini finalize at once."""

import asyncio

import numpy as np

from fintwin_voice import native_compat

native_compat.install()

from livekit import rtc  # noqa: E402

from fintwin_voice.gemini_stt import STT  # noqa: E402


class FakeSession:
    def __init__(self) -> None:
        self.sent: list[str] = []

    async def send_realtime_input(self, *, audio=None, audio_stream_end=None) -> None:
        self.sent.append("audio" if audio is not None else "end" if audio_stream_end else "?")


async def test_flush_sends_audio_stream_end_and_audio_can_resume() -> None:
    stt = STT(api_key="test-key", language="en-IN")
    stream = stt.stream()
    stream._task.cancel()  # don't open a real Gemini connection
    session = FakeSession()
    frame = rtc.AudioFrame(np.zeros(160, dtype=np.int16).tobytes(), 16000, 1, 160)

    sender = asyncio.create_task(stream._send_loop(session))
    stream.push_frame(frame)
    stream.flush()
    stream.push_frame(frame)
    stream.end_input()
    await asyncio.wait_for(sender, 5)
    # end_input() flushes too, so the stream may end with a second (harmless) "end".
    assert session.sent[:4] == ["audio", "end", "audio", "end"]
    assert set(session.sent[4:]) <= {"end"}
    await stream.aclose()
