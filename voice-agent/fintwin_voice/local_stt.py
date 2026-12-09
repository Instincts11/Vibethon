"""Free, unlimited speech-to-text that runs inside the worker.

faster-whisper (MIT) with Whisper ``base.en`` (141 MB, int8): about 0.6-0.9 s to
transcribe a spoken question on an ordinary CPU. No API key, no quota. LiveKit
runs it after the VAD detects the end of each utterance.

Whisper invents text on silence and noise ("Thank you.", "you"). A segment is
dropped when the model itself says it is probably not speech, so background
noise never turns into a question, or into a "thanks" the agent replies to.
"""

from __future__ import annotations

import asyncio
import logging
import os
import threading
from pathlib import Path

import numpy as np

from fintwin_voice import native_compat

native_compat.install()  # no-op unless Windows blocks LiveKit's native modules; idempotent

from livekit import rtc  # noqa: E402
from livekit.agents import APIConnectionError, stt  # noqa: E402
from livekit.agents.types import NOT_GIVEN, APIConnectOptions, NotGivenOr  # noqa: E402
from livekit.agents.utils import AudioBuffer, shortuuid  # noqa: E402

logger = logging.getLogger("fintwin.voice")

WHISPER_RATE = 16000
DEFAULT_MODEL = "base.en"
DEFAULT_MODEL_DIR = Path(__file__).resolve().parent.parent / "models" / "whisper"
#: Above this, Whisper thinks the segment is not speech.
NO_SPEECH_THRESHOLD = 0.6
#: Below this average log-probability the words are a guess.
MIN_AVG_LOGPROB = -1.0

_models: dict[tuple[str, str], object] = {}
_lock = threading.Lock()


def stt_threads() -> int:
    raw = os.environ.get("VOICE_STT_THREADS", "").strip()
    if raw.isdigit() and int(raw) > 0:
        return int(raw)
    return max(1, min(4, (os.cpu_count() or 2) // 3))


def load_model(name: str = DEFAULT_MODEL, model_dir: Path = DEFAULT_MODEL_DIR):
    """One Whisper model per process (downloaded from Hugging Face on first use)."""
    key = (name, str(model_dir.resolve()))
    with _lock:
        model = _models.get(key)
        if model is None:
            from faster_whisper import WhisperModel

            model_dir.mkdir(parents=True, exist_ok=True)
            model = WhisperModel(
                name,
                device="cpu",
                compute_type="int8",
                cpu_threads=stt_threads(),
                download_root=str(model_dir),
            )
            _models[key] = model
        return model


def warm_up(name: str = DEFAULT_MODEL, model_dir: Path = DEFAULT_MODEL_DIR) -> None:
    model = load_model(name, model_dir)
    segments, _ = model.transcribe(np.zeros(WHISPER_RATE, dtype=np.float32), language="en", beam_size=1)
    list(segments)


def to_whisper_audio(frame: rtc.AudioFrame) -> np.ndarray:
    """Mono float32 at 16 kHz, whatever LiveKit delivered."""
    pcm = np.frombuffer(frame.data, dtype=np.int16).astype(np.float32) / 32768.0
    if frame.num_channels > 1:
        pcm = pcm.reshape(-1, frame.num_channels).mean(axis=1)
    if frame.sample_rate == WHISPER_RATE or pcm.size == 0:
        return pcm
    target = int(pcm.size * WHISPER_RATE / frame.sample_rate)
    return np.interp(np.linspace(0, pcm.size - 1, target), np.arange(pcm.size), pcm).astype(np.float32)


# What Whisper "hears" in silence, noise or speaker echo. Because "thank you" and
# "bye" end the call, these are kept only when the model is sure it was speech.
_HALLUCINATIONS = {
    "thank you",
    "thanks",
    "thank you very much",
    "thank you so much",
    "thanks for watching",
    "thank you for watching",
    "bye",
    "bye bye",
    "goodbye",
    "you",
    "okay",
    "so",
    "oh",
    "yeah",
}


def _plain(text: str) -> str:
    return " ".join("".join(ch for ch in text.lower() if ch.isalpha() or ch == " ").split())


def kept_text(segments) -> tuple[str, float]:
    """Join the segments that are real speech; return (text, confidence 0-1)."""
    segments = list(segments)
    words, scores = [], []
    for seg in segments:
        if _plain(seg.text) in _HALLUCINATIONS and (seg.no_speech_prob > 0.3 or seg.avg_logprob < -0.6):
            continue  # a stock phrase Whisper makes up from noise: only trust it when it's clear
        if len(_plain(seg.text).split()) <= 3 and (seg.no_speech_prob > 0.5 or seg.avg_logprob < -0.9):
            continue  # a short fragment the model is unsure is speech at all
        if seg.no_speech_prob > NO_SPEECH_THRESHOLD and seg.avg_logprob < MIN_AVG_LOGPROB / 2:
            continue  # the model says this is noise, not words
        if seg.avg_logprob < MIN_AVG_LOGPROB * 1.5:
            continue  # pure guesswork
        words.append(seg.text.strip())
        scores.append(float(np.exp(seg.avg_logprob)))
    text = " ".join(w for w in words if w)
    return text, (min(scores) if scores else 0.0)


class WhisperSTT(stt.STT):
    def __init__(
        self,
        *,
        model: str = DEFAULT_MODEL,
        model_dir: Path = DEFAULT_MODEL_DIR,
        vocabulary: list[str] | None = None,
    ) -> None:
        super().__init__(capabilities=stt.STTCapabilities(streaming=False, interim_results=False))
        self._name = model
        self._dir = model_dir
        # Whisper's prompt biases spelling towards these words (Swiggy, lakh, EMI...).
        self._prompt = ", ".join((vocabulary or [])[:40]) or None

    @property
    def model(self) -> str:
        return f"whisper-{self._name}"

    @property
    def provider(self) -> str:
        return "faster-whisper"

    def _transcribe(self, audio: np.ndarray) -> tuple[str, float]:
        model = load_model(self._name, self._dir)
        segments, _info = model.transcribe(
            audio,
            language="en",
            beam_size=1,
            initial_prompt=self._prompt,
            condition_on_previous_text=False,
            vad_filter=False,  # LiveKit's VAD already cut the utterance
        )
        return kept_text(segments)

    async def _recognize_impl(
        self,
        buffer: AudioBuffer,
        *,
        language: NotGivenOr[str] = NOT_GIVEN,
        conn_options: APIConnectOptions,
    ) -> stt.SpeechEvent:
        frame = rtc.combine_audio_frames(buffer)
        audio = to_whisper_audio(frame)
        try:
            text, confidence = await asyncio.to_thread(self._transcribe, audio) if audio.size else ("", 0.0)
        except Exception as exc:
            raise APIConnectionError(f"local speech recognition failed: {exc}") from exc
        return stt.SpeechEvent(
            type=stt.SpeechEventType.FINAL_TRANSCRIPT,
            request_id=shortuuid(),
            alternatives=[stt.SpeechData(language="en", text=text, confidence=confidence)],
        )


if __name__ == "__main__":  # python -m fintwin_voice.local_stt  -> download + warm up
    logging.basicConfig(level=logging.INFO)
    warm_up()
    print(f"Whisper {DEFAULT_MODEL} ready in {DEFAULT_MODEL_DIR}")
