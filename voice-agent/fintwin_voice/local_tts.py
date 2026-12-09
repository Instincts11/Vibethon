"""Free, unlimited text-to-speech that runs inside the worker.

Kokoro-82M (Apache-2.0), via kokoro-onnx: an 88 MB int8 model that speaks about
three times faster than real time on an ordinary CPU. No API key, no quota, no
audio leaves the worker. It is the default voice engine; Gemini TTS is optional
(VOICE_TTS_PROVIDER=gemini) and falls back to this one when its quota runs out.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import threading
from datetime import date
from pathlib import Path

import numpy as np

from fintwin_voice import native_compat

native_compat.install()  # no-op unless Windows blocks LiveKit's native modules; idempotent

from livekit.agents import APIConnectionError, tts  # noqa: E402
from livekit.agents.types import DEFAULT_API_CONNECT_OPTIONS, APIConnectOptions  # noqa: E402
from livekit.agents.utils import shortuuid  # noqa: E402

logger = logging.getLogger("fintwin.voice")

SAMPLE_RATE = 24000
MODEL_FILE = "kokoro-v1.0.int8.onnx"
VOICES_FILE = "voices-v1.0.bin"
MODEL_URL = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
DEFAULT_MODEL_DIR = Path(__file__).resolve().parent.parent / "models"

#: The voice ids the web app offers (named after Gemini's voices) mapped to the
#: closest-sounding Kokoro voices, so the voice picker works with either engine.
VOICE_MAP = {
    "Kore": "af_heart",  # firm, clear
    "Puck": "am_puck",  # upbeat
    "Charon": "am_michael",  # informative
    "Aoede": "bf_emma",  # breezy (British)
}
DEFAULT_VOICE = "af_heart"

_engines: dict[Path, object] = {}
_engine_lock = threading.Lock()


def ensure_models(model_dir: Path = DEFAULT_MODEL_DIR) -> tuple[Path, Path]:
    """Download the model files once (about 120 MB) if they aren't there yet."""
    model_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for name in (MODEL_FILE, VOICES_FILE):
        path = model_dir / name
        if not path.exists() or path.stat().st_size == 0:
            import httpx

            logger.info("downloading_voice_model", extra={"file": name})
            partial = path.with_suffix(path.suffix + ".part")
            with httpx.stream("GET", MODEL_URL + name, follow_redirects=True, timeout=120) as response:
                response.raise_for_status()
                with partial.open("wb") as out:
                    for chunk in response.iter_bytes(1 << 20):
                        out.write(chunk)
            partial.replace(path)  # atomic: never leave a half-written model behind
        paths.append(path)
    return paths[0], paths[1]


def tts_threads() -> int:
    """CPU threads for synthesis. ONNX Runtime defaults to every core and spins
    between runs, which starves the worker's audio, speech-to-text and LiveKit
    keep-alives (seen as "worker ping timed out"). A few threads are plenty for
    an 82M model. Override with VOICE_TTS_THREADS."""
    raw = os.environ.get("VOICE_TTS_THREADS", "").strip()
    if raw.isdigit() and int(raw) > 0:
        return int(raw)
    return max(1, min(4, (os.cpu_count() or 2) // 3))


def _session(model: Path):
    import onnxruntime as ort

    options = ort.SessionOptions()
    options.intra_op_num_threads = tts_threads()
    options.inter_op_num_threads = 1
    options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    # Don't busy-wait between runs: idle threads must give the CPU back.
    options.add_session_config_entry("session.intra_op.allow_spinning", "0")
    options.add_session_config_entry("session.inter_op.allow_spinning", "0")
    return ort.InferenceSession(str(model), sess_options=options, providers=["CPUExecutionProvider"])


def load_engine(model_dir: Path = DEFAULT_MODEL_DIR):
    """One Kokoro instance per process (the ONNX session is safe to share)."""
    model_dir = model_dir.resolve()
    with _engine_lock:
        engine = _engines.get(model_dir)
        if engine is None:
            from kokoro_onnx import Kokoro

            model, voices = ensure_models(model_dir)
            engine = Kokoro.from_session(_session(model), str(voices))
            _engines[model_dir] = engine
        return engine


def warm_up(model_dir: Path = DEFAULT_MODEL_DIR) -> None:
    """Load the model and run one short synthesis so the first reply isn't slow."""
    engine = load_engine(model_dir)
    engine.create("Hello.", voice=DEFAULT_VOICE, speed=1.0, lang="en-us")


_MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)


def _say_date(match: re.Match) -> str:
    try:
        day = date(int(match[1]), int(match[2]), int(match[3]))
    except ValueError:
        return match[0]
    return f"{day.day} {_MONTHS[day.month - 1]} {day.year}"


def speakable(text: str) -> str:
    """Rewrite symbols the phonemizer would misread. Figures keep their value:
    "₹18,969" becomes "18,969 rupees", "2026-12-18" becomes "18 December 2026"."""
    text = re.sub(r"\b(\d{4})-(\d{2})-(\d{2})\b", _say_date, text)
    text = re.sub(
        r"(?:₹|\bRs\.?\s?|\bINR\s?)\s?(\d[\d,]*(?:\.\d+)?)(\s?(?:lakh|crore|k)\b)?",
        lambda m: f"{m[1]}{m[2] or ''} rupees",
        text,
    )
    text = text.replace("₹", " rupees ").replace("&", " and ")
    return re.sub(r"\s+", " ", text).strip()


def clauses(text: str, min_chars: int = 30) -> list[str]:
    """Split a sentence at ", " / "; " / ": " into clauses of at least ``min_chars``,
    so the first words can play while the rest is still being generated.
    "18,969" has no space after its comma and is never split."""
    parts = [p for p in re.split(r"(?<=[,;:])\s+", text) if p]
    out: list[str] = []
    for part in parts:
        if out and len(out[-1]) < min_chars:
            out[-1] = f"{out[-1]} {part}"
        else:
            out.append(part)
    if len(out) > 1 and len(out[-1]) < min_chars // 2:
        out[-2] = f"{out[-2]} {out.pop()}"  # don't end on a two-word fragment
    return out


class KokoroTTS(tts.TTS):
    def __init__(
        self, voice: str = "Kore", *, speed: float = 1.0, model_dir: Path = DEFAULT_MODEL_DIR
    ) -> None:
        super().__init__(
            capabilities=tts.TTSCapabilities(streaming=False), sample_rate=SAMPLE_RATE, num_channels=1
        )
        self.voice = VOICE_MAP.get(voice, voice if voice in VOICE_MAP.values() else DEFAULT_VOICE)
        self.speed = speed
        self.model_dir = model_dir

    @property
    def model(self) -> str:
        return "kokoro-82m"

    @property
    def provider(self) -> str:
        return "kokoro"

    def synthesize(
        self, text: str, *, conn_options: APIConnectOptions = DEFAULT_API_CONNECT_OPTIONS
    ) -> KokoroStream:
        return KokoroStream(tts=self, input_text=text, conn_options=conn_options)


class KokoroStream(tts.ChunkedStream):
    _tts: KokoroTTS

    async def _run(self, output_emitter: tts.AudioEmitter) -> None:
        output_emitter.initialize(
            request_id=shortuuid(), sample_rate=SAMPLE_RATE, num_channels=1, mime_type="audio/pcm"
        )
        text = speakable(self._input_text)
        try:
            # CPU-bound: run off the event loop so audio and turn-taking keep flowing.
            engine = await asyncio.to_thread(load_engine, self._tts.model_dir) if text else None
            for clause in clauses(text) if text else []:
                samples, _rate = await asyncio.to_thread(
                    engine.create, clause, voice=self._tts.voice, speed=self._tts.speed, lang="en-us"
                )
                pcm = (np.clip(np.asarray(samples, dtype=np.float32), -1.0, 1.0) * 32767).astype(np.int16)
                output_emitter.push(pcm.tobytes())  # plays while the next clause is generated
        except Exception as exc:
            raise APIConnectionError(f"local speech failed: {exc}") from exc
        output_emitter.flush()


if __name__ == "__main__":  # python -m fintwin_voice.local_tts  -> download + warm up
    logging.basicConfig(level=logging.INFO)
    warm_up()
    print(f"Kokoro voice ready in {DEFAULT_MODEL_DIR}")
