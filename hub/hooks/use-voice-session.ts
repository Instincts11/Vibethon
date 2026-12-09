"use client";

import {
  createLocalAudioTrack,
  DisconnectReason,
  type LocalAudioTrack,
  type Participant,
  type RemoteParticipant,
  type RemoteTrack,
  Room,
  RoomEvent,
  Track,
} from "livekit-client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  AGENT_JOIN_TIMEOUT_MS,
  type AgentState,
  connectErrorMessage,
  disconnectMessage,
  endedMessage,
  endedTone,
  LIVE_NOTE_MS,
  micErrorMessage,
  type NoticeKind,
  parseVoiceEvent,
  TRANSCRIPTION_TOPIC,
  VOICE_TOPIC,
  type VoiceAnswerEvent,
  type VoiceStatus,
  voiceSupport,
} from "@/lib/voice";

export type VoiceNotice = { tone: "error" | "info"; text: string };
/** A spoken turn that is not a chat entry, shown for a few seconds in the voice bar. */
export type LiveNote = { kind: NoticeKind; heard: string; message: string };

type Options = {
  /**
   * Called only for verified answers from the user's data: these are the only
   * spoken turns that become chat entries. Small talk, unclear audio, refusals
   * and errors are shown in the voice bar as a `liveNote` instead.
   */
  onAnswer: (event: VoiceAnswerEvent) => void;
};

type Live = {
  room: Room;
  mic: LocalAudioTrack;
  audioEls: HTMLMediaElement[];
  joinTimer?: number;
  noteTimer?: number;
  /** Set when we chose to leave, so the disconnect isn't reported as an error. */
  leaving: boolean;
  /** Until connected, failures are reported by the connect call's catch. */
  connected: boolean;
  /** Set when the agent announced the end, so we show its reason instead. */
  endedReason?: string;
};

function browserEnv() {
  return {
    isSecureContext: typeof window !== "undefined" ? window.isSecureContext : false,
    hasGetUserMedia: typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia,
    hasWebRTC: typeof window !== "undefined" && typeof window.RTCPeerConnection === "function",
  };
}

/**
 * One voice session at a time: microphone -> LiveKit room -> FinTwin agent.
 *
 * Every await in `start` re-checks that the attempt is still current, so
 * "End" (or closing the chat, signing out, leaving the page) during any step
 * releases the microphone and the room without races.
 */
export function useVoiceSession({ onAnswer }: Options) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [agentState, setAgentState] = useState<AgentState>();
  const [notice, setNotice] = useState<VoiceNotice>();
  const [muted, setMuted] = useState(false);
  const [caption, setCaption] = useState("");
  const [liveNote, setLiveNote] = useState<LiveNote>();
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [startedAt, setStartedAt] = useState<number>();

  const liveRef = useRef<Live | null>(null);
  const attemptRef = useRef(0);
  const onAnswerRef = useRef(onAnswer);
  useEffect(() => {
    onAnswerRef.current = onAnswer;
  }, [onAnswer]);

  const teardown = useCallback(async (live: Live | null) => {
    if (!live) return;
    live.leaving = true;
    window.clearTimeout(live.joinTimer);
    window.clearTimeout(live.noteTimer);
    live.room.unregisterTextStreamHandler(VOICE_TOPIC);
    live.room.unregisterTextStreamHandler(TRANSCRIPTION_TOPIC);
    for (const el of live.audioEls) {
      el.remove();
    }
    live.mic.stop();
    await live.room.disconnect().catch(() => undefined);
  }, []);

  const resetUi = useCallback(() => {
    setStatus("idle");
    setAgentState(undefined);
    setMuted(false);
    setCaption("");
    setLiveNote(undefined);
    setAudioBlocked(false);
    setStartedAt(undefined);
  }, []);

  /** End the session (user action). Safe to call in any state. */
  const stop = useCallback(async () => {
    attemptRef.current += 1; // cancels an in-flight start
    const live = liveRef.current;
    liveRef.current = null;
    if (live) setStatus("ending");
    await teardown(live);
    resetUi();
  }, [resetUi, teardown]);

  /** Tear down after a failure and tell the user why. */
  const fail = useCallback(
    async (text: string, tone: VoiceNotice["tone"] = "error") => {
      attemptRef.current += 1;
      const live = liveRef.current;
      liveRef.current = null;
      await teardown(live);
      resetUi();
      setNotice({ tone, text });
    },
    [resetUi, teardown],
  );

  const start = useCallback(
    async ({ voice, conversationId }: { voice?: string; conversationId?: string }) => {
      if (liveRef.current || status !== "idle") return; // double-click / already running
      const attempt = ++attemptRef.current;
      const stale = () => attempt !== attemptRef.current;
      setNotice(undefined);

      const support = voiceSupport(browserEnv());
      if (!support.ok) {
        setNotice({ tone: "error", text: support.reason });
        return;
      }

      // 1. Microphone first: a denied permission must not open a room.
      setStatus("requesting-mic");
      let mic: LocalAudioTrack;
      try {
        mic = await createLocalAudioTrack({ echoCancellation: true, noiseSuppression: true, autoGainControl: true });
      } catch (error) {
        if (!stale()) {
          resetUi();
          setNotice({ tone: "error", text: micErrorMessage(error) });
        }
        return;
      }
      if (stale()) {
        mic.stop();
        return;
      }

      // 2. Token + agent dispatch from the API.
      setStatus("connecting");
      let session;
      try {
        session = await api.voiceSession({ voice, conversation_id: conversationId });
      } catch (error) {
        mic.stop();
        if (!stale()) {
          resetUi();
          setNotice({ tone: "error", text: connectErrorMessage(error) });
        }
        return;
      }
      if (stale()) {
        mic.stop();
        return;
      }

      // 3. Join the room.
      const room = new Room({ adaptiveStream: true, dynacast: true, disconnectOnPageLeave: true });
      const live: Live = { room, mic, audioEls: [], leaving: false, connected: false };
      liveRef.current = live;

      const agentPresent = () => [...room.remoteParticipants.values()].some((p) => p.isAgent);

      room.registerTextStreamHandler(VOICE_TOPIC, async (reader, participant) => {
        const sender = room.remoteParticipants.get(participant.identity);
        if (!sender?.isAgent) return; // only the agent may drive the chat
        const event = parseVoiceEvent(await reader.readAll());
        if (!event || liveRef.current !== live) return;
        if (event.type === "ended") {
          live.endedReason = event.reason;
          return;
        }
        setCaption("");
        window.clearTimeout(live.noteTimer);
        if (event.type === "answer") {
          setLiveNote(undefined);
          onAnswerRef.current(event);
          return;
        }
        // Not an answer from the user's data: show it briefly, keep the chat clean.
        setLiveNote({ kind: event.kind, heard: event.heard, message: event.message });
        live.noteTimer = window.setTimeout(() => liveRef.current === live && setLiveNote(undefined), LIVE_NOTE_MS);
      });

      // Live caption of what the user is saying (the agent transcribes it).
      room.registerTextStreamHandler(TRANSCRIPTION_TOPIC, async (reader) => {
        // The agent also transcribes its own speech; show only ours.
        const about = reader.info.attributes?.["lk.transcribed_track_id"];
        const mine = room.localParticipant.getTrackPublication(Track.Source.Microphone)?.trackSid;
        if (!about || about !== mine) return;
        let text = "";
        for await (const chunk of reader) {
          if (liveRef.current !== live) return;
          text += chunk;
          setCaption(text.slice(-160));
        }
        if (reader.info.attributes?.["lk.transcription_final"] === "true") {
          window.setTimeout(() => liveRef.current === live && setCaption(""), 2500);
        }
      });

      room
        .on(RoomEvent.TrackSubscribed, (track: RemoteTrack, _pub, participant: RemoteParticipant) => {
          if (track.kind !== Track.Kind.Audio || !participant.isAgent) return;
          const el = track.attach();
          el.setAttribute("data-fintwin-voice", "");
          document.body.appendChild(el);
          live.audioEls.push(el);
        })
        .on(RoomEvent.ParticipantAttributesChanged, (changed: Record<string, string>, participant: Participant) => {
          const next = changed["lk.agent.state"];
          if (participant.isAgent && next) setAgentState(next as AgentState);
        })
        .on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
          if (!participant.isAgent || liveRef.current !== live) return;
          window.clearTimeout(live.joinTimer);
          setStatus("live");
          setStartedAt(Date.now());
        })
        .on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
          if (!participant.isAgent || liveRef.current !== live || live.leaving) return;
          // The agent leaving first means it ended the session (or crashed).
          void fail(
            live.endedReason ? endedMessage(live.endedReason) : "The voice assistant disconnected. Tap the mic to start again.",
            live.endedReason ? endedTone(live.endedReason) : "error",
          );
        })
        .on(RoomEvent.Reconnecting, () => liveRef.current === live && setStatus("reconnecting"))
        .on(RoomEvent.Reconnected, () => liveRef.current === live && setStatus(agentPresent() ? "live" : "waiting-agent"))
        .on(RoomEvent.AudioPlaybackStatusChanged, () => setAudioBlocked(!room.canPlaybackAudio))
        .on(RoomEvent.MediaDevicesError, (error: Error) => {
          if (liveRef.current === live) void fail(micErrorMessage(error));
        })
        .on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
          if (liveRef.current !== live || live.leaving || !live.connected) return;
          if (live.endedReason) {
            void fail(endedMessage(live.endedReason), endedTone(live.endedReason));
            return;
          }
          const name = reason === undefined ? undefined : DisconnectReason[reason];
          const message = disconnectMessage(name);
          if (message) void fail(message);
          else void stop();
        });

      try {
        await room.connect(session.server_url, session.participant_token);
        live.connected = true;
        if (stale()) return void teardown(live);
        await room.localParticipant.publishTrack(mic, { source: Track.Source.Microphone, dtx: true, red: true });
        if (stale()) return void teardown(live);
      } catch (error) {
        if (!stale()) await fail(connectErrorMessage(error));
        return;
      }

      // Autoplay: this runs from the user's click, which usually unlocks audio.
      await room.startAudio().catch(() => undefined);
      setAudioBlocked(!room.canPlaybackAudio);

      if (agentPresent()) {
        setStatus("live");
        setStartedAt(Date.now());
      } else {
        setStatus("waiting-agent");
        live.joinTimer = window.setTimeout(() => {
          if (liveRef.current === live && !agentPresent()) {
            void fail("The voice assistant didn't answer. It may be offline; please try again in a minute.");
          }
        }, AGENT_JOIN_TIMEOUT_MS);
      }
    },
    [fail, resetUi, status, stop, teardown],
  );

  const toggleMute = useCallback(async () => {
    const live = liveRef.current;
    if (!live) return;
    if (live.mic.isMuted) await live.mic.unmute();
    else await live.mic.mute();
    setMuted(live.mic.isMuted);
  }, []);

  /** Retry playback after the browser blocked autoplay (needs a click). */
  const unlockAudio = useCallback(async () => {
    const live = liveRef.current;
    if (!live) return;
    await live.room.startAudio().catch(() => undefined);
    setAudioBlocked(!live.room.canPlaybackAudio);
  }, []);

  // Never leave a microphone or room open when the component goes away.
  useEffect(
    () => () => {
      attemptRef.current += 1;
      const live = liveRef.current;
      liveRef.current = null;
      void teardown(live);
    },
    [teardown],
  );

  return {
    status,
    active: status !== "idle",
    agentState,
    notice,
    clearNotice: useCallback(() => setNotice(undefined), []),
    muted,
    caption,
    liveNote,
    audioBlocked,
    startedAt,
    start,
    stop,
    toggleMute,
    unlockAudio,
  };
}
