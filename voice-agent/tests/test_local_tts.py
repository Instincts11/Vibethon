"""The free local voice (Kokoro): text shaping, voice mapping, and real synthesis."""

import os

for name, value in {
    "LIVEKIT_URL": "wss://t",
    "LIVEKIT_API_KEY": "k",
    "LIVEKIT_API_SECRET": "s",
    "GOOGLE_API_KEY": "g",
}.items():
    os.environ.setdefault(name, value)

import agent  # noqa: E402
import pytest  # noqa: E402

from fintwin_voice import local_tts  # noqa: E402
from fintwin_voice.config import AgentConfig, ConfigError  # noqa: E402
from fintwin_voice.local_tts import KokoroTTS, clauses, speakable  # noqa: E402

BASE = {"LIVEKIT_URL": "wss://t", "LIVEKIT_API_KEY": "k", "LIVEKIT_API_SECRET": "s", "GOOGLE_API_KEY": "g"}
HAVE_MODEL = (local_tts.DEFAULT_MODEL_DIR / local_tts.MODEL_FILE).exists()


@pytest.mark.parametrize(
    ("text", "spoken"),
    [
        ("You spent ₹18,969 on food.", "You spent 18,969 rupees on food."),
        ("Reach ₹5 lakh by June.", "Reach 5 lakh rupees by June."),
        ("Rs. 649 a month", "649 rupees a month"),
        ("Next charge is on 2026-12-18.", "Next charge is on 18 December 2026."),
        ("Food & Dining", "Food and Dining"),
        ("43.7% of spend", "43.7% of spend"),  # figures untouched
        ("2026-13-45 stays", "2026-13-45 stays"),  # not a real date
    ],
)
def test_speakable_reads_symbols_without_changing_figures(text: str, spoken: str) -> None:
    assert speakable(text) == spoken


def test_app_voices_map_to_kokoro_voices() -> None:
    assert KokoroTTS("Kore").voice == "af_heart"
    assert KokoroTTS("Puck").voice == "am_puck"
    assert KokoroTTS("Charon").voice == "am_michael"
    assert KokoroTTS("Aoede").voice == "bf_emma"
    assert KokoroTTS("Nonsense").voice == local_tts.DEFAULT_VOICE


def test_local_voice_is_the_default_and_provider_is_validated() -> None:
    assert AgentConfig.from_env(BASE).tts_provider == "local"
    assert AgentConfig.from_env({**BASE, "VOICE_TTS_PROVIDER": "Gemini"}).tts_provider == "gemini"
    with pytest.raises(ConfigError):
        AgentConfig.from_env({**BASE, "VOICE_TTS_PROVIDER": "polly"})


@pytest.mark.skipif(not HAVE_MODEL, reason="Kokoro model not downloaded (python -m fintwin_voice.local_tts)")
async def test_kokoro_speaks_a_reply_sentence_by_sentence() -> None:
    engine = agent.wrap_tts([KokoroTTS("Kore")], whole_reply=False)
    stream = engine.stream()
    stream.push_text("You spent ₹18,969 on food last month. That is 43.7% of your spending.")
    stream.end_input()
    samples = 0
    async for event in stream:
        samples += event.frame.samples_per_channel
    await stream.aclose()
    seconds = samples / local_tts.SAMPLE_RATE
    assert 3 < seconds < 15, seconds  # real speech, not silence or a stub


def test_long_sentences_are_spoken_clause_by_clause() -> None:
    refusal = (
        "I can only answer questions about your FinTwin finances: spending, savings, income, "
        "bills, net worth, your health score, anomalies, subscriptions or what-if scenarios."
    )
    parts = clauses(refusal)
    assert parts[0] == "I can only answer questions about your FinTwin finances:"
    assert " ".join(parts) == refusal  # nothing lost or reordered
    assert all(len(p) >= 15 for p in parts)


def test_figures_are_never_split() -> None:
    assert clauses("You spent 18,969 rupees on Food and Dining last month, 43.7% of total spend.") == [
        "You spent 18,969 rupees on Food and Dining last month,",
        "43.7% of total spend.",
    ]
    assert clauses("Short one.") == ["Short one."]
