"""The free local listener (Whisper): noise filtering, audio conversion, and a real
round trip: Kokoro speaks a question, Whisper must hear it back."""

import os
from types import SimpleNamespace

for name, value in {"LIVEKIT_URL": "wss://t", "LIVEKIT_API_KEY": "k", "LIVEKIT_API_SECRET": "s"}.items():
    os.environ.setdefault(name, value)

import numpy as np  # noqa: E402
import pytest  # noqa: E402

from fintwin_voice import local_stt, local_tts  # noqa: E402
from fintwin_voice.local_stt import WhisperSTT, kept_text, to_whisper_audio  # noqa: E402
from livekit import rtc  # noqa: E402

HAVE_MODELS = (local_tts.DEFAULT_MODEL_DIR / local_tts.MODEL_FILE).exists() and any(
    local_stt.DEFAULT_MODEL_DIR.glob("models--Systran--faster-whisper-base.en")
)


def seg(text: str, no_speech: float = 0.01, logprob: float = -0.2):
    return SimpleNamespace(text=text, no_speech_prob=no_speech, avg_logprob=logprob)


def test_real_speech_is_kept_with_a_confidence() -> None:
    text, confidence = kept_text([seg(" How much did I"), seg(" spend on food?")])
    assert text == "How much did I spend on food?"
    assert 0.7 < confidence <= 1.0


def test_whisper_noise_hallucinations_are_dropped() -> None:
    # The classic "Thank you." on a burst of noise: the model itself flags it.
    assert kept_text([seg(" Thank you.", no_speech=0.9, logprob=-0.8)]) == ("", 0.0)
    # A stock phrase is kept only when Whisper is sure it was speech: a phantom
    # "Thank you." from echo must never hang up the call.
    assert kept_text([seg(" Thank you.", no_speech=0.4, logprob=-0.3)]) == ("", 0.0)
    assert kept_text([seg(" Thank you.", no_speech=0.05, logprob=-0.75)]) == ("", 0.0)
    assert kept_text([seg(" Thank you.", no_speech=0.02, logprob=-0.2)])[0] == "Thank you."
    assert kept_text([seg(" Buy me!", no_speech=0.6, logprob=-0.5)]) == ("", 0.0)
    # Pure guesswork is dropped too.
    assert kept_text([seg(" xyz", logprob=-2.0)]) == ("", 0.0)


def test_audio_is_converted_to_16k_mono_float() -> None:
    stereo = np.zeros(48000 * 2, dtype=np.int16)  # 1 s, 48 kHz, 2 channels
    frame = rtc.AudioFrame(stereo.tobytes(), 48000, 2, 48000)
    audio = to_whisper_audio(frame)
    assert audio.dtype == np.float32 and audio.size == 16000


@pytest.mark.skipif(not HAVE_MODELS, reason="local voice models not downloaded")
@pytest.mark.parametrize(
    "question",
    ["How much did I spend on food last month?", "What is my net worth?", "Okay, goodbye."],
)
async def test_round_trip_kokoro_to_whisper(question: str) -> None:
    samples, rate = local_tts.load_engine().create(question, voice="af_heart", speed=1.0, lang="en-us")
    pcm = (np.clip(samples, -1, 1) * 32767).astype(np.int16)
    frame = rtc.AudioFrame(pcm.tobytes(), rate, 1, pcm.size)
    event = await WhisperSTT(vocabulary=["FinTwin", "Swiggy"]).recognize([frame])
    heard = event.alternatives[0].text
    norm = lambda s: "".join(ch for ch in s.lower() if ch.isalnum() or ch == " ").split()  # noqa: E731
    assert norm(heard) == norm(question), heard


@pytest.mark.skipif(not HAVE_MODELS, reason="local voice models not downloaded")
async def test_silence_is_heard_as_nothing() -> None:
    frame = rtc.AudioFrame(np.zeros(24000 * 2, dtype=np.int16).tobytes(), 24000, 1, 48000)
    event = await WhisperSTT().recognize([frame])
    assert event.alternatives[0].text == ""
