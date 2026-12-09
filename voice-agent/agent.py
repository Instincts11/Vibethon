"""FinTwin voice agent worker.

    python agent.py dev             # local development (auto-reload)
    python agent.py start           # production
    python agent.py download-files  # fetch the Silero VAD model (run once / in the image)

The API's POST /api/v1/voice/session mints the browser's LiveKit token with an
explicit dispatch to this worker (agent name ``fintwin-voice``), so a job runs
only for rooms a signed-in user opened. Speech: Gemini STT -> FinTwin's
verified chat engine -> Gemini TTS, with Silero VAD for turn-taking.
"""

from __future__ import annotations

import asyncio
import json
import logging
from pathlib import Path

from fintwin_voice import native_compat

#: Native modules replaced by stand-ins (empty on Linux / production).
REPLACED_NATIVE = native_compat.install()  # before livekit.agents is imported

from livekit import rtc
from livekit.agents import (
    Agent,
    AgentServer,
    AgentSession,
    JobContext,
    JobExecutorType,
    JobProcess,
    cli,
    room_io,
    stt,
    tokenize,
    tts,
)
from livekit.agents.voice.events import AgentStateChangedEvent, CloseEvent, ErrorEvent, UserStateChangedEvent
from livekit.plugins import google, silero

from fintwin_voice import local_stt, local_tts
from fintwin_voice.config import AgentConfig, ConfigError, load_env_files
from fintwin_voice.engine import (
    EngineError,
    ErrorKind,
    FinTwinClient,
    notice_payload,
    refusal_kind,
    ui_payload,
)
from fintwin_voice.gemini_stt import STT as FastFinalGeminiSTT
from fintwin_voice.llm_adapter import FinTwinLLM
from fintwin_voice.local_stt import WhisperSTT
from fintwin_voice.local_tts import KokoroTTS
from fintwin_voice.session_meta import MetadataError, SessionMeta, parse_metadata
from fintwin_voice.speech import Utterance, classify, greeting, reply_for, to_speech

logger = logging.getLogger("fintwin.voice")

#: Text-stream topic the browser listens on for answers and session events.
EVENTS_TOPIC = "fintwin.voice"
TTS_STYLE = (
    "Speak clearly and warmly at a calm, unhurried pace, like a trusted financial assistant. "
    "Read every amount and percentage exactly as written."
)

load_env_files()
try:
    CONFIG = AgentConfig.from_env()
except ConfigError as exc:  # fail fast with a clear message, before registering with LiveKit
    raise SystemExit(f"fintwin voice agent: {exc}") from None


#: Never split a reply: the tokenizer batches sentences until it reaches this length.
WHOLE_REPLY_CHARS = 100_000


def turn_options() -> dict:
    """LiveKit's local turn-detector model by default (best endpointing). Where
    that native model can't load, VAD silence detection, with a longer pause
    allowance so a breath mid-question doesn't split it into two turns."""
    if "livekit.local_inference" in REPLACED_NATIVE:
        return {
            "turn_handling": {"turn_detection": "vad", "endpointing": {"min_delay": 0.9, "max_delay": 3.0}}
        }
    return {}


class QuotaWatch:
    """Remembers whether any TTS model hit its quota during the session.

    The fallback adapter's final error ("all TTSs are unavailable") drops the
    429 underneath, so the session end reason is decided from what each model
    reported instead.
    """

    def __init__(self) -> None:
        self.quota_hit = False

    def record(self, event: object) -> None:
        if _is_quota_error(getattr(event, "error", None)):
            self.quota_hit = True


def build_tts(voice: str, watch: QuotaWatch | None = None) -> tts.TTS:
    """The reply voice.

    Default ("local"): Kokoro, running in this worker: free, no quota. Spoken
    sentence by sentence, so the first words start while the rest is generated.

    "gemini": Gemini TTS, each reply in ONE request, falling back across models
    and finally to Kokoro, so a spent quota never silences the agent.

    LiveKit normally sends one TTS request per sentence. Gemini's free tier
    allows only a few TTS requests a minute (and ~10 a day per model), so a
    3-sentence reply could exhaust it. Replies here are short, so synthesising
    them whole costs little latency and makes each turn a single request.
    """
    local = KokoroTTS(voice, model_dir=_model_dir())
    if CONFIG.tts_provider == "local":
        return wrap_tts([local], watch, whole_reply=False)
    return wrap_tts(
        [
            *(
                google.beta.GeminiTTS(
                    api_key=CONFIG.google_api_key, model=model, voice_name=voice, instructions=TTS_STYLE
                )
                for model in CONFIG.tts_models
            ),
            local,
        ],
        watch,
    )


def build_stt() -> stt.STT:
    """Speech-to-text. Default ("local"): Whisper in this worker, free with no quota."""
    if CONFIG.stt_provider == "local":
        return WhisperSTT(model=CONFIG.whisper_model, vocabulary=CONFIG.vocabulary)
    stt_kwargs = {"model": CONFIG.stt_model} if CONFIG.stt_model else {}
    return FastFinalGeminiSTT(
        api_key=CONFIG.google_api_key,
        language=CONFIG.language,
        custom_vocabulary=CONFIG.vocabulary,
        **stt_kwargs,
    )


def _model_dir() -> Path:
    return Path(CONFIG.tts_model_dir) if CONFIG.tts_model_dir else local_tts.DEFAULT_MODEL_DIR


def wrap_tts(engines: list[tts.TTS], watch: QuotaWatch | None = None, *, whole_reply: bool = True) -> tts.TTS:
    if watch is not None:
        for engine in engines:
            engine.on("error", watch.record)
    # No retries on the same model: a quota error won't clear in seconds, the next model will answer.
    chain: tts.TTS = engines[0] if len(engines) == 1 else tts.FallbackAdapter(engines, max_retry_per_tts=0)
    return tts.StreamAdapter(
        tts=chain,
        sentence_tokenizer=(
            tokenize.blingfire.SentenceTokenizer(
                retain_format=True, min_sentence_len=1, min_token_len=WHOLE_REPLY_CHARS
            )
            if whole_reply
            else tokenize.blingfire.SentenceTokenizer(retain_format=True)
        ),
    )


def _is_quota_error(error: BaseException | None) -> bool:
    seen = 0
    while error is not None and seen < 6:
        text = f"{getattr(error, 'status_code', '')} {error}".lower()
        if "429" in text or "quota" in text or "resource_exhausted" in text:
            return True
        error = getattr(error, "error", None) or error.__cause__ or error.__context__
        seen += 1
    return False


class VoiceController:
    """Per-session state and side effects shared by the agent and the engine adapter."""

    END_FALLBACK_SECONDS = 15.0

    def __init__(self, ctx: JobContext, meta: SessionMeta, client: FinTwinClient) -> None:
        self.ctx = ctx
        self.meta = meta
        self.client = client
        self.conversation_id = meta.conversation_id
        self.session: AgentSession | None = None
        self._ending = False
        self.tts_watch = QuotaWatch()
        self._end_after_speech: str | None = None
        self._away_strikes = 0
        self._tasks: set[asyncio.Task] = set()

    # -- browser events ------------------------------------------------------
    async def publish(self, event: dict) -> None:
        """Best effort: the user may already have left the room."""
        try:
            room = self.ctx.room
            if room.isconnected():
                await room.local_participant.send_text(json.dumps(event), topic=EVENTS_TOPIC)
        except Exception:  # noqa: BLE001
            logger.debug("publish_failed", extra={"type": event.get("type")})

    # -- one user turn -------------------------------------------------------
    async def respond(self, question: str) -> str:
        """Every user turn comes through here (it is the pipeline's LLM node),
        whatever path produced it, so routing can't be bypassed.

        Only a verified answer computed from the user's data is published as an
        ``answer`` (and so added to the chat). Everything else, from small talk and
        unclear audio to refusals and errors, is a ``notice``: spoken, and shown
        briefly in the voice bar, never stored in the chat.
        """
        kind = classify(question)
        if kind is Utterance.EMPTY:
            return ""  # noise or a cough: say nothing
        if kind is Utterance.UNCLEAR:
            # Don't guess what was meant: ask again, keep the chat clean.
            reply = reply_for(kind)
            await self.publish(notice_payload("unclear", question, reply))
            return reply
        if kind is not Utterance.QUESTION:
            # Greetings, thanks, help, goodbye: answered here, never sent to the
            # engine (which would answer "thanks" with a financial overview).
            reply = reply_for(kind, self.meta.user_name)
            await self.publish(notice_payload("smalltalk", question, reply))
            if kind in (Utterance.THANKS, Utterance.GOODBYE):
                # A thank-you or goodbye closes the conversation, after the warm farewell.
                self.end_after_reply("user_goodbye")
            return reply
        try:
            answer = await self.client.ask(question, self.conversation_id)
        except EngineError as exc:
            logger.warning("engine_error", extra={"kind": exc.kind.value, "detail": exc.detail})
            await self.publish(notice_payload("error", question, exc.spoken, exc.kind.value))
            if exc.ends_session:
                self.end_after_reply("session_expired")
            return exc.spoken
        except Exception:
            logger.exception("engine_unexpected_error")
            spoken = EngineError(ErrorKind.UNAVAILABLE).spoken
            await self.publish(notice_payload("error", question, spoken, ErrorKind.UNAVAILABLE.value))
            return spoken
        refused = refusal_kind(answer)
        if refused:
            await self.publish(notice_payload(refused, question, answer.text))
            return to_speech(answer.text)
        if not answer.text.strip():
            spoken = EngineError(ErrorKind.UNAVAILABLE).spoken
            await self.publish(notice_payload("error", question, spoken, ErrorKind.UNAVAILABLE.value))
            return spoken
        self.conversation_id = answer.conversation_id or self.conversation_id
        await self.publish(ui_payload(answer))
        return to_speech(answer.text)

    # -- session lifecycle ---------------------------------------------------
    def spawn(self, coro) -> None:
        task = asyncio.create_task(coro)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    def end_after_reply(self, reason: str) -> None:
        """End the session once the reply being prepared has been spoken."""
        self._end_after_speech = reason
        self.spawn(self._end_fallback(reason))

    async def _end_fallback(self, reason: str) -> None:
        # Safety net if the speaking -> listening transition never comes
        # (speech failed, or a text-only session).
        await asyncio.sleep(self.END_FALLBACK_SECONDS)
        if self._end_after_speech == reason:
            self._end_after_speech = None
            await self.end(reason)

    async def end(self, reason: str, farewell: str | None = None) -> None:
        if self._ending or self.session is None:
            return
        self._ending = True
        logger.info("session_ending", extra={"reason": reason})
        if farewell:
            try:
                await self.session.say(farewell, allow_interruptions=False).wait_for_playout()
            except Exception:
                logger.debug("farewell_not_played", exc_info=True)
        await self.publish({"type": "ended", "reason": reason})
        # Room is deleted on close (RoomOptions.delete_room_on_close), which
        # disconnects the browser with a clear "room deleted" reason.
        self.session.shutdown(drain=True)

    def on_agent_state(self, ev: AgentStateChangedEvent) -> None:
        if ev.old_state == "speaking" and self._end_after_speech:
            reason, self._end_after_speech = self._end_after_speech, None
            self.spawn(self.end(reason))

    def on_user_state(self, ev: UserStateChangedEvent) -> None:
        if ev.new_state == "speaking":
            self._away_strikes = 0
        elif ev.new_state == "away" and self.session is not None and not self._ending:
            self._away_strikes += 1
            if self._away_strikes == 1:
                self.session.say("Are you still there? Ask me anything, or say goodbye to finish.")
            else:
                self.spawn(
                    self.end(
                        "idle", "I'll close voice chat for now. Tap the microphone whenever you need me."
                    )
                )

    def on_error(self, ev: ErrorEvent) -> None:
        recoverable = getattr(ev.error, "recoverable", True)
        logger.warning("session_error", extra={"source": type(ev.error).__name__, "recoverable": recoverable})
        if recoverable:
            return
        # Every TTS model failed (or STT died). A voice session that can't speak
        # is confusing, so end it with a clear reason for the voice bar. The
        # answer itself was already delivered to the chat as text.
        if type(ev.error).__name__ == "TTSError":
            quota = _is_quota_error(ev.error) or self.tts_watch.quota_hit
            reason = "speech_quota" if quota else "speech_unavailable"
        else:
            reason = "listening_unavailable"
        self.spawn(self.end(reason))

    async def aclose(self) -> None:
        for task in list(self._tasks):
            task.cancel()
        await self.client.aclose()

    async def time_limit(self) -> None:
        await asyncio.sleep(self.meta.max_session_seconds)
        await self.end(
            "time_limit", "We've reached the time limit for this voice session. Start a new one anytime."
        )


class FinTwinVoiceAgent(Agent):
    def __init__(self, controller: VoiceController) -> None:
        super().__init__(
            # Not sent to any model: the "LLM" is FinTwin's deterministic engine.
            instructions="FinTwin voice assistant. Answers come only from the FinTwin engine.",
        )
        self._ctrl = controller

    async def on_enter(self) -> None:
        self.session.say(greeting(self._ctrl.meta.user_name))


def prewarm(proc: JobProcess) -> None:
    proc.userdata["vad"] = silero.VAD.load()
    # Load the local voice and listener (downloaded on first run) before any call starts.
    if CONFIG.stt_provider == "local":
        local_stt.warm_up(CONFIG.whisper_model)
    local_tts.warm_up(_model_dir())


# Each call in its own process, on every OS. LiveKit defaults to threads on
# Windows, where a call's audio work (VAD, speech-to-text, the local voice)
# shares the worker's interpreter and starves its LiveKit keep-alive.
server = AgentServer(
    setup_fnc=prewarm,
    port=CONFIG.health_port,
    job_executor_type=JobExecutorType.PROCESS,
    # Starting a call process loads the VAD and the local voice model; on
    # Windows (spawn, no fork) that takes longer than LiveKit's 10 s default.
    initialize_process_timeout=60.0,
    # Keep call processes loaded and waiting, so a call starts in a second or two
    # instead of loading the models first (~10-30 s, past the browser's 20 s wait).
    # Each one holds ~475 MB, so not LiveKit's one-per-core production default.
    num_idle_processes=CONFIG.idle_processes,
)


@server.rtc_session(agent_name=CONFIG.agent_name)
async def entrypoint(ctx: JobContext) -> None:
    ctx.log_context_fields = {"room": ctx.room.name}
    try:
        meta = parse_metadata(ctx.job.metadata)
    except MetadataError as exc:
        # Fail fast and visibly instead of leaving the browser waiting.
        logger.error("bad_dispatch_metadata", extra={"reason": str(exc)})
        await ctx.connect()
        await ctx.room.local_participant.send_text(
            json.dumps(
                {
                    "type": "error",
                    "code": "bad_session",
                    "message": "This voice session is invalid. Please start again.",
                }
            ),
            topic=EVENTS_TOPIC,
        )
        await ctx.delete_room()
        return

    client = FinTwinClient(CONFIG.api_url, meta.api_token, timeout=CONFIG.request_timeout_seconds)
    controller = VoiceController(ctx, meta, client)
    ctx.add_shutdown_callback(controller.aclose)

    session = AgentSession(
        vad=ctx.proc.userdata["vad"],
        stt=build_stt(),
        llm=FinTwinLLM(controller.respond),
        tts=build_tts(meta.voice, controller.tts_watch),
        user_away_timeout=CONFIG.user_away_seconds,
        **turn_options(),
    )
    controller.session = session
    session.on("agent_state_changed", controller.on_agent_state)
    session.on("user_state_changed", controller.on_user_state)
    session.on("error", controller.on_error)

    @session.on("close")
    def _on_close(ev: CloseEvent) -> None:
        logger.info(
            "session_closed",
            extra={"reason": str(ev.reason), "error": type(ev.error).__name__ if ev.error else None},
        )

    await session.start(
        agent=FinTwinVoiceAgent(controller),
        room=ctx.room,
        room_options=room_io.RoomOptions(
            # Only the human who opened the session; typed questions use the REST chat.
            participant_kinds=[rtc.ParticipantKind.PARTICIPANT_KIND_STANDARD],
            text_input=False,
            close_on_disconnect=True,
            delete_room_on_close=True,
        ),
        # Personal finance audio and transcripts are not uploaded for observability.
        record=False,
    )
    controller.spawn(controller.time_limit())


if __name__ == "__main__":
    cli.run_app(server)
