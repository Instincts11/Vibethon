"""End-to-end voice smoke test against a running API + agent worker + LiveKit.

Plays the browser's part with a synthetic voice:

1. POST /voice/session (demo mode, or FINTWIN_TOKEN for a real account)
2. join the LiveKit room; the agent must join and greet (audio)
3. edge cases, in one session (skip with --quick):
   - an off-topic question: refused out loud, an "out_of_scope" notice, NO answer
   - background noise: no answer event (silence, or an "unclear" notice)
4. speak a finance question; expect exactly one verified answer event + spoken reply
5. say "thank you" to end; expect a warm farewell, an "ended" event and the room to close

    python scripts/smoke_e2e.py
    python scripts/smoke_e2e.py --question "How much did I save last month?"
    python scripts/smoke_e2e.py --quick

The test's own speech is made with the local Kokoro voice and cached in
.cache/smoke/. Nothing here needs a Google key.

Uses LIVEKIT_* / GOOGLE_API_KEY from the environment (or the .env files the
agent reads). Exit code 0 means every step passed.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from fintwin_voice import native_compat

native_compat.install()

import httpx  # noqa: E402
import numpy as np  # noqa: E402
from livekit import rtc  # noqa: E402

from fintwin_voice.config import load_env_files  # noqa: E402

SAMPLE_RATE = 24000  # Gemini TTS output
FRAME_MS = 10
TOPIC = "fintwin.voice"
CACHE_DIR = Path(__file__).resolve().parent.parent / ".cache" / "smoke"
OFF_TOPIC = "What's the weather like in Mumbai today?"


def log(step: str, detail: str = "") -> None:
    print(f"[{time.strftime('%H:%M:%S')}] {step}{': ' + detail if detail else ''}", flush=True)


async def synthesize(text: str) -> np.ndarray:
    """Speak ``text`` as the user (cached on disk)."""
    cached = CACHE_DIR / f"kokoro-{hashlib.sha1(text.encode()).hexdigest()[:16]}.npy"
    if cached.exists():
        return np.load(cached)
    samples = await _synthesize(text)
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    np.save(cached, samples)
    return samples


def noise(seconds: float, level: int = 900, seed: int = 7) -> np.ndarray:
    """Background hiss/chatter-like noise: no words in it."""
    rng = np.random.default_rng(seed)
    hiss = rng.normal(0, level, int(SAMPLE_RATE * seconds))
    return np.clip(hiss, -32768, 32767).astype(np.int16)


async def _synthesize(text: str) -> np.ndarray:
    """The "user" speaks with the local Kokoro voice (free; a different voice from the agent's)."""
    from fintwin_voice import local_tts

    samples, rate = await asyncio.to_thread(
        local_tts.load_engine().create, text, voice="am_adam", speed=1.0, lang="en-us"
    )
    assert rate == SAMPLE_RATE
    return (np.clip(samples, -1, 1) * 32767).astype(np.int16)


async def speak(source: rtc.AudioSource, samples: np.ndarray, trailing_silence_s: float = 1.5) -> None:
    per_frame = SAMPLE_RATE * FRAME_MS // 1000
    padded = np.concatenate([samples, np.zeros(int(SAMPLE_RATE * trailing_silence_s), dtype=np.int16)])
    for start in range(0, len(padded), per_frame):
        chunk = padded[start : start + per_frame]
        if len(chunk) < per_frame:
            chunk = np.pad(chunk, (0, per_frame - len(chunk)))
        frame = rtc.AudioFrame(chunk.tobytes(), SAMPLE_RATE, 1, per_frame)
        await source.capture_frame(frame)


async def wait_for(predicate, timeout: float, what: str) -> None:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if predicate():
            return
        await asyncio.sleep(0.1)
    raise TimeoutError(f"timed out after {timeout:.0f}s waiting for {what}")


async def main(api: str, question: str, edge_cases: bool) -> int:
    load_env_files()
    headers = (
        {"Authorization": f"Bearer {os.environ['FINTWIN_TOKEN']}"} if os.environ.get("FINTWIN_TOKEN") else {}
    )

    log("synthesizing test speech")
    # Sequential: free-tier TTS allows only a few requests a minute.
    off_topic_audio = await synthesize(OFF_TOPIC) if edge_cases else None
    question_audio = await synthesize(question)
    goodbye_audio = await synthesize("Thank you so much for your help.")

    async with httpx.AsyncClient(timeout=15) as http:
        response = await http.post(f"{api}/voice/session", json={"voice": "Kore"}, headers=headers)
        response.raise_for_status()
        session = response.json()
    log("session minted", session["room_name"])

    events: list[dict] = []
    agent_audio = {"frames": 0, "loud": 0}
    tasks: set[asyncio.Future] = set()  # keep references so pending tasks are not garbage-collected
    state = {"agent": "", "disconnected": False}
    room = rtc.Room()

    def on_text(reader: rtc.TextStreamReader, participant: str) -> None:
        async def read() -> None:
            event = json.loads(await reader.read_all())
            events.append(event)
            log("event", json.dumps(event, ensure_ascii=False)[:300])

        tasks.add(asyncio.ensure_future(read()))

    room.register_text_stream_handler(TOPIC, on_text)

    @room.on("track_subscribed")
    def on_track(track: rtc.Track, pub, participant: rtc.RemoteParticipant) -> None:
        if track.kind != rtc.TrackKind.KIND_AUDIO:
            return

        async def consume() -> None:
            async for ev in rtc.AudioStream(track):
                data = np.frombuffer(ev.frame.data, dtype=np.int16)
                agent_audio["frames"] += 1
                if data.size and np.abs(data).mean() > 300:
                    agent_audio["loud"] += 1

        tasks.add(asyncio.ensure_future(consume()))

    @room.on("participant_attributes_changed")
    def on_attrs(changed: dict, participant: rtc.Participant) -> None:
        if "lk.agent.state" in changed:
            state["agent"] = changed["lk.agent.state"]
            log("agent state", state["agent"])

    @room.on("disconnected")
    def on_disconnected(reason) -> None:
        state["disconnected"] = True
        log("room disconnected", str(reason))

    await room.connect(session["server_url"], session["participant_token"])
    source = rtc.AudioSource(SAMPLE_RATE, 1)
    track = rtc.LocalAudioTrack.create_audio_track("microphone", source)
    await room.local_participant.publish_track(
        track, rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_MICROPHONE)
    )
    log("joined room; waiting for agent")

    failures: list[str] = []
    try:
        await wait_for(
            lambda: any(
                p.kind == rtc.ParticipantKind.PARTICIPANT_KIND_AGENT
                for p in room.remote_participants.values()
            ),
            30,
            "the agent to join (is the worker running?)",
        )
        log("agent joined")
        await wait_for(lambda: agent_audio["loud"] > 20, 30, "the spoken greeting")
        await wait_for(lambda: state["agent"] == "listening", 40, "the greeting to finish")
        log("greeting heard", f"{agent_audio['loud']} loud frames")

        def since(mark: int, kind: str) -> list[dict]:
            return [e for e in events[mark:] if e.get("type") == kind]

        async def settle() -> None:
            await wait_for(lambda: state["agent"] == "listening", 90, "the agent to finish speaking")

        if edge_cases:
            # Off-topic: refused out loud, shown as a notice, never a chat answer.
            mark, loud_before = len(events), agent_audio["loud"]
            log("asking (off-topic)", OFF_TOPIC)
            await speak(source, off_topic_audio)
            await wait_for(
                lambda: since(mark, "notice") or since(mark, "answer"),
                60,
                "a reply to the off-topic question",
            )
            notices = since(mark, "notice")
            if since(mark, "answer"):
                failures.append(
                    f"off-topic question produced a chat answer: {since(mark, 'answer')[0]['answer'][:120]}"
                )
            elif notices[0].get("kind") != "out_of_scope":
                failures.append(
                    f"off-topic question gave a {notices[0].get('kind')} notice, expected out_of_scope"
                )
            else:
                log("refused (voice bar only)", notices[0]["message"][:120])
            await wait_for(lambda: agent_audio["loud"] > loud_before + 20, 40, "the spoken refusal")
            await settle()

            # Background noise: must never turn into a chat answer.
            mark = len(events)
            log("playing background noise")
            await speak(source, noise(2.0), trailing_silence_s=2.0)
            await asyncio.sleep(6)
            await settle()
            if since(mark, "answer"):
                failures.append(f"noise produced a chat answer: {since(mark, 'answer')[0]}")
            else:
                kinds = [e.get("kind") for e in since(mark, "notice")]
                log("noise ignored", f"notices: {kinds or 'none'}")

        mark, loud_before = len(events), agent_audio["loud"]
        log("asking", question)
        await speak(source, question_audio)
        await wait_for(lambda: since(mark, "answer") or since(mark, "notice"), 60, "an answer event")
        answers = since(mark, "answer")
        if not answers:
            notice = since(mark, "notice")[0]
            failures.append(
                f"finance question was not answered: {notice.get('kind')}: {notice.get('message')}"
            )
        else:
            answer = answers[0]
            log("verified answer", answer["answer"][:200])
            log("transcribed question", answer["question"])
            log("provenance", json.dumps(answer.get("ai")))
        await wait_for(lambda: agent_audio["loud"] > loud_before + 20, 40, "the spoken answer")
        await settle()
        log("spoken answer heard", f"{agent_audio['loud'] - loud_before} loud frames")
        if len(since(mark, "answer")) != 1:
            failures.append(
                f"expected exactly one chat answer for one question, got {len(since(mark, 'answer'))}"
            )

        log("saying thank you")
        await speak(source, goodbye_audio)
        await wait_for(lambda: any(e.get("type") == "ended" for e in events), 45, "the session to end")
        await wait_for(lambda: state["disconnected"], 30, "the room to close")
        log("session ended by agent", next(e for e in events if e.get("type") == "ended")["reason"])
    except TimeoutError as exc:
        failures.append(str(exc))
    finally:
        if not state["disconnected"]:
            await room.disconnect()

    if failures:
        for failure in failures:
            log("FAIL", failure)
        return 1
    chat_entries = [e for e in events if e.get("type") == "answer"]
    log(
        "chat would show",
        f"{len(chat_entries)} answer(s): " + " | ".join(e["question"] for e in chat_entries),
    )
    farewell = next((e for e in events if e.get("kind") == "smalltalk"), {}).get("message", "")
    if "Come back" not in farewell:
        log("FAIL", f"closing was not a warm farewell: {farewell!r}")
        return 1
    log("farewell", farewell)
    log("PASS", "greeting, edge cases, verified answer, spoken reply and warm goodbye all worked")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--api", default=os.environ.get("FINTWIN_API_URL", "http://127.0.0.1:8081/api/v1"))
    parser.add_argument("--question", default="How much did I spend on food last month?")
    parser.add_argument("--quick", action="store_true", help="skip the off-topic and noise edge cases")
    args = parser.parse_args()
    sys.exit(asyncio.run(main(args.api.rstrip("/"), args.question, edge_cases=not args.quick)))
