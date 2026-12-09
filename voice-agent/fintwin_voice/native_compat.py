"""Let the worker start where Windows Application Control blocks LiveKit's native helpers.

``livekit-agents`` imports two small native modules at import time:

* ``livekit.local_inference``: LiveKit's own turn-detector and inference VAD.
  This agent uses neither (Silero VAD via onnxruntime, VAD/STT endpointing).
* ``livekit.blingfire``: sentence/word splitting used to chunk replies for TTS.

Windows Smart App Control can block these unsigned DLLs, which stops the whole
package importing. ``install()`` must run before ``livekit.agents`` is
imported. Where the real modules load (Linux containers, production, most
machines) it does nothing. On Windows, when one is blocked, it installs a
stand-in: a pure-Python splitter for blingfire, and for local_inference a
module whose models raise a clear error if ever used, so nothing degrades
silently.
"""

from __future__ import annotations

import logging
import os
import re
import sys
import types

logger = logging.getLogger("fintwin.voice")

_LOCAL_INFERENCE_HINT = (
    "LiveKit's local inference library could not be loaded on this machine "
    "(Windows Application Control blocked it). The LiveKit turn-detector and "
    "inference VAD are unavailable here; run the agent on Linux (Docker) to use them."
)

# A sentence: from the first non-space up to terminal punctuation (plus closing
# quotes/brackets) followed by whitespace or the end, or to the end of the text.
# "₹1,234.56" and "3.5%" don't split: the period isn't followed by whitespace.
_SENTENCE = re.compile(r"\S.*?(?:[.!?…]+[\"'”’)\]]*(?=\s|$)|$)", re.S)
_WORD = re.compile(r"\w+(?:['’]\w+)*|[^\w\s]", re.U)


def _spans(pattern: re.Pattern[str], text: str) -> list[tuple[int, int]]:
    spans = []
    for match in pattern.finditer(text):
        start, end = match.span()
        while end > start and text[end - 1].isspace():
            end -= 1
        if end > start:
            spans.append((start, end))
    return spans


def text_to_sentences_with_offsets(text: str) -> tuple[str, list[tuple[int, int]]]:
    spans = _spans(_SENTENCE, text)
    return "\n".join(text[s:e] for s, e in spans), spans


def text_to_sentences(text: str) -> str:
    return text_to_sentences_with_offsets(text)[0]


def text_to_words_with_offsets(text: str) -> tuple[str, list[tuple[int, int]]]:
    spans = _spans(_WORD, text)
    return " ".join(text[s:e] for s, e in spans), spans


def text_to_words(text: str) -> str:
    return text_to_words_with_offsets(text)[0]


def _unavailable(*_args, **_kwargs):
    raise RuntimeError(_LOCAL_INFERENCE_HINT)


def _blingfire_shim() -> types.ModuleType:
    module = types.ModuleType("livekit.blingfire")
    module.__doc__ = "Pure-Python stand-in for livekit.blingfire (native module blocked)."
    module.text_to_sentences = text_to_sentences
    module.text_to_sentences_with_offsets = text_to_sentences_with_offsets
    module.text_to_words = text_to_words
    module.text_to_words_with_offsets = text_to_words_with_offsets
    return module


def _local_inference_shim() -> types.ModuleType:
    module = types.ModuleType("livekit.local_inference")
    module.__doc__ = "Stand-in: " + _LOCAL_INFERENCE_HINT
    module.EOT = type("EOT", (), {"__init__": _unavailable})
    module.VAD = type("VAD", (), {"__init__": _unavailable})
    module.init_eot = _unavailable
    module.init_vad = _unavailable
    module.EOT_MAX_SAMPLES = 32000
    module.VAD_WINDOW_SAMPLES = 512
    # livekit-agents builds its default TurnDetector eagerly (even when another
    # turn mode is chosen), which reads the English threshold. The value is a
    # placeholder: the model itself raises if anything tries to run it.
    module.EOT_THRESHOLDS = types.MappingProxyType({"en": 0.5})
    # Don't let job processes try to preload the blocked models.
    os.environ.setdefault("LIVEKIT_AGENTS_PRELOAD_LOCAL_INFERENCE", "0")
    return module


def install() -> list[str]:
    """Install stand-ins for blocked modules; return the names replaced."""
    replaced: list[str] = []
    for name, build in (
        ("livekit.blingfire", _blingfire_shim),
        ("livekit.local_inference", _local_inference_shim),
    ):
        try:
            __import__(name)
            continue
        except ImportError as exc:
            # Only the Windows code-integrity block is worked around; any other
            # broken install (or any other OS) must fail loudly.
            if sys.platform != "win32" or "Application Control" not in str(exc):
                raise
        sys.modules[name] = build()
        replaced.append(name)
    if replaced:
        logger.warning("native_modules_replaced", extra={"modules": replaced})
    return replaced
