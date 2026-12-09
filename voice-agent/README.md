# FinTwin voice agent

Talk to FinTwin instead of typing. The chat panel's mic button opens a private
LiveKit room; this worker joins it, listens, and answers out loud with the
**same verified answers as the text chat**. No language model writes the
spoken figures: every question goes to the API's `/intelligence/chat`, where
numbers come from the ledger and any AI wording is checked figure by figure.

```
Browser (mic) ──WebRTC──▶ LiveKit room ◀── this worker
                                             │  Silero VAD: when you stop talking
                                             │  Whisper (local): speech → question
                                             │  FinTwin API: question → verified answer
                                             ▼  Kokoro (local): answer → speech
Browser ◀── audio + "fintwin.voice" events (answer cards in the chat thread)
```

## Free speech, no quota

Both speech engines run **inside this worker**, on the CPU. There is no API key,
no per-request bill and no daily limit, and no audio is sent to a speech service.

| | Engine | Licence | Model | Speed (ordinary laptop CPU) |
|---|---|---|---|---|
| Listening | [faster-whisper](https://github.com/SYSTRAN/faster-whisper), Whisper `base.en` | MIT | 141 MB | a spoken question in ~0.6–0.9 s |
| Speaking | [Kokoro-82M](https://github.com/thewh1teagle/kokoro-onnx) (int8) | Apache-2.0 | 120 MB | ~3× faster than real time; first words in ~1.5 s |

The models download on first start into `models/` (git-ignored), or ahead of
time with `python -m fintwin_voice.local_stt` and `python -m fintwin_voice.local_tts`.
The Docker image bakes them in. A call process uses about 475 MB of RAM.

Gemini speech is still available if you have a paid key:
`VOICE_STT_PROVIDER=gemini` and/or `VOICE_TTS_PROVIDER=gemini`, plus
`GOOGLE_API_KEY`. Gemini TTS falls back to Kokoro when its quota runs out. On the
free tier, Gemini allows about 10 spoken replies a day per model, and its live
transcription was seen taking 10–50 s per question.

## How a session starts

1. The browser asks for the microphone first (a refused permission never opens a room).
2. `POST /api/v1/voice/session` returns a LiveKit token for a fresh room
   (`fintwin-voice-<random>`, max 2 participants, microphone only) with an
   explicit dispatch of agent `fintwin-voice`.
3. The dispatch metadata carries a short-lived API token **scoped to the chat
   endpoint only**: the agent can ask questions as that user and nothing else.
4. LiveKit starts this worker in the room; it greets the user by first name.

## Run locally

Needs Python 3.11–3.12, the API running, and the LiveKit keys (read from
`voice-agent/.env`, falling back to `backend/.env`). No Google key is needed.

```bash
cd voice-agent
python -m venv .venv
.venv\Scripts\activate             # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
python agent.py download-files     # once: Silero VAD model
python -m fintwin_voice.local_stt  # once: Whisper (~140 MB); otherwise on first start
python -m fintwin_voice.local_tts  # once: Kokoro (~120 MB); otherwise on first start
python agent.py dev                # or: python agent.py start
```

The API shows the mic button when `LIVEKIT_URL`, `LIVEKIT_API_KEY` and
`LIVEKIT_API_SECRET` are set in `backend/.env`.

### Check it end to end

```bash
python scripts/smoke_e2e.py
```

Plays the browser's part with a synthetic voice: mints a session, joins the
room, waits for the spoken greeting, then runs the edge cases in the same
session. It asks an off-topic question (must be refused, with no chat answer),
plays background noise (must not produce a chat answer), asks a finance
question (exactly one verified answer, spoken), says "goodbye" and checks that
the agent closes the room. `--quick` skips the edge cases. The test's own speech
is made with the local Kokoro voice (a different voice from the agent's) and
cached in `.cache/smoke/`. No Google key is needed. Exit code 0 means every step passed.

### Windows note

Windows Smart App Control can block two unsigned LiveKit DLLs
(`livekit.blingfire`, `livekit.local_inference`). `fintwin_voice/native_compat.py`
detects this and substitutes a pure-Python sentence splitter, and VAD-based turn
detection in place of LiveKit's local turn-detector model. Nothing changes on
Linux, where production runs the real modules.

## Behaviour

**The chat rule:** a spoken turn becomes a chat entry only when it is a
verified answer computed from the user's data (one question, one reply).
Everything else is spoken and shown for a few seconds in the voice bar, never
stored in the chat.

| Situation | What happens |
|---|---|
| Finance question | Engine answer spoken (markdown stripped, figures untouched); answer card with takeaways and provenance in the chat |
| Off-topic ("what's the weather?", "tell me a joke") | API refuses: "I can only answer questions about your FinTwin finances…". Spoken, shown in the voice bar as *Outside FinTwin's scope*, not added to the chat; no model call, nothing stored |
| Unclear speech ("how much did I spend on…", a stray word, garbled or non-Latin transcript) | "Sorry, I didn't catch that. Could you say it again?" The engine is not asked to guess; the voice bar shows *Didn't catch that* |
| "um", "[noise]", a cough | Nothing said, nothing shown |
| Long answer | Spoken up to ~600 characters at a sentence boundary, "the full answer is in the chat" |
| "Hi", "okay", "got it", "what can you do?" | Short reply in the voice bar ("okay" gets "Anything else?"); never sent to the engine, not added to the chat |
| "Thank you", "thanks a lot", "appreciate it" (any wording) | Warm thank-you by name that invites them back ("You're very welcome, Priya! … Come back anytime…"), then the call ends |
| "Bye", "that's all", "I'm done", "no thanks", "have a nice day" | Warm goodbye that invites them back, then the call ends |
| "Thanks, but what about rent?" | A thank-you followed by a question is answered as a question |
| Silence | After 30 s: "Are you still there?"; after another 30 s the session closes |
| Time limit (15 min default) | Spoken notice, then the room closes |
| User talks over the agent | The agent stops and listens |
| API slow or down | "I couldn't reach your financial records just now…" (connect errors retried once; timeouts never resent, since the API records the conversation) |
| Rate limited | "Please try again in N seconds" |
| Agent token expired or refused | Says so, then ends the session |
| Bad dispatch metadata | Error event, room deleted immediately |
| Engine error or empty answer | Spoken apology, *Couldn't answer* in the voice bar; nothing added to the chat |
| Speech engine failure | Session ends with the reason in the voice bar; typing still works |
| Noise that Whisper mistakes for words ("Thank you.") | Dropped when Whisper itself rates it as non-speech or a guess |
| Prompt injection by voice | Same guard as typed chat (API side) |

Privacy: session recording to LiveKit Cloud is off (`record=False`), the browser
can publish only its microphone, and the room is deleted when the session ends.

## Configuration

See [`.env.example`](.env.example). `VOICE_AGENT_NAME` must match the API's.
`VOICE_WHISPER_MODEL` trades speed for accuracy (`tiny.en`, `base.en`, `small.en`).
Each call runs in its own process (also on Windows, where LiveKit defaults to
threads), so one call's audio work can't stall the worker's LiveKit connection.
`GOOGLE_GENAI_API_VERSION` defaults to `v1beta`: google-genai 3.x defaults to
`v1`, which rejects the `speechConfig` Gemini TTS needs.

## Tests

```bash
pytest -q
```

156 tests: the local listener and voice (including a real round trip where
Kokoro speaks a question and Whisper must hear it back word for word, and noise
filtering), speech shaping and routing (including a golden set of unclear,
noise and short-but-valid utterances), metadata validation, engine client
errors and refusals, config, TTS wrapping and quota detection, the LLM adapter
inside LiveKit's stream machinery, and full conversation flows in LiveKit's
text mode (no server or audio needed). The "only verified answers reach the
chat" rule is asserted for every kind of turn.

The API side has its own golden set in `backend/tests/test_copilot_scope.py`:
which questions are in scope, which tool each one routes to, and that every
in-scope answer quotes figures from the ledger or the calculated health score.

## Deploy

`Dockerfile` builds a worker that connects out to LiveKit (no inbound port).
`render.yaml` at the repo root defines it as the `fintwin-voice` background worker.
It also runs on LiveKit Cloud Agents, Cloud Run jobs, or any container host.
