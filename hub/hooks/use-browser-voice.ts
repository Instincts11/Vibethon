"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import {
  browserVoiceSupport,
  GREETING_REPLY,
  isUnclear,
  MAX_SILENT_ROUNDS,
  rankVoices,
  recognitionErrorMessage,
  routeReply,
  sentences,
  speakable,
  UNCLEAR_REPLY,
  voiceStyle,
} from "@/lib/browser-voice";
import {
  type AgentState,
  endedMessage,
  LIVE_NOTE_MS,
  micErrorMessage,
  type VoiceAnswerEvent,
  type VoiceStatus,
} from "@/lib/voice";
import type { LiveNote, VoiceNotice } from "./use-voice-session";

// The Web Speech API's recognition half isn't in TypeScript's DOM types yet.
type RecognitionAlternative = { transcript: string; confidence: number };
type RecognitionResult = { isFinal: boolean; 0: RecognitionAlternative; length: number };
type RecognitionEvent = { resultIndex: number; results: { length: number; [index: number]: RecognitionResult } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** True when this browser can run voice chat on its own (Chrome, Edge, Safari). */
export function browserVoiceAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    !!recognitionCtor() &&
    "speechSynthesis" in window
  );
}

/** The browser's English voices, best first, as voice-menu options. */
export function useBrowserVoices(enabled: boolean): { id: string; style: string }[] {
  const [options, setOptions] = useState<{ id: string; style: string }[]>([]);
  useEffect(() => {
    if (!enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () =>
      setOptions(
        rankVoices(window.speechSynthesis.getVoices()).map((voice) => ({
          id: voice.name,
          style: voiceStyle(voice.lang),
        })),
      );
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, [enabled]);
  return options;
}

const SESSION_LIMIT_MS = 15 * 60_000;

type Session = {
  conversationId?: string;
  voiceName?: string;
  recognition?: Recognition;
  silentRounds: number;
  busy: boolean;
  noteTimer?: number;
  limitTimer?: number;
};

type Options = { onAnswer: (event: VoiceAnswerEvent) => void };

/**
 * Free voice chat with no server: browser speech recognition -> the verified
 * FinTwin chat endpoint -> browser speech synthesis. Returns the same shape as
 * `useVoiceSession`, so the chat UI drives either one.
 *
 * Every async step re-checks that its session is still current, so "End",
 * closing the chat or signing out mid-answer never speaks into a closed call.
 */
export function useBrowserVoice({ onAnswer }: Options) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [agentState, setAgentState] = useState<AgentState>();
  const [notice, setNotice] = useState<VoiceNotice>();
  const [muted, setMuted] = useState(false);
  const [caption, setCaption] = useState("");
  const [liveNote, setLiveNote] = useState<LiveNote>();
  const [startedAt, setStartedAt] = useState<number>();

  const sessionRef = useRef<Session | null>(null);
  const mutedRef = useRef(false);
  const onAnswerRef = useRef(onAnswer);
  useEffect(() => {
    onAnswerRef.current = onAnswer;
  }, [onAnswer]);

  const halt = useCallback((session: Session | null) => {
    if (!session) return;
    window.clearTimeout(session.noteTimer);
    window.clearTimeout(session.limitTimer);
    session.recognition?.abort();
    session.recognition = undefined;
    window.speechSynthesis?.cancel();
  }, []);

  const resetUi = useCallback(() => {
    setStatus("idle");
    setAgentState(undefined);
    setMuted(false);
    mutedRef.current = false;
    setCaption("");
    setLiveNote(undefined);
    setStartedAt(undefined);
  }, []);

  const stop = useCallback(async () => {
    const session = sessionRef.current;
    sessionRef.current = null;
    halt(session);
    resetUi();
  }, [halt, resetUi]);

  const finish = useCallback(
    (text: string, tone: VoiceNotice["tone"]) => {
      const session = sessionRef.current;
      sessionRef.current = null;
      halt(session);
      resetUi();
      setNotice({ tone, text });
    },
    [halt, resetUi],
  );

  /** Read text aloud; resolves when done (or when the call ends). */
  const speak = useCallback((session: Session, text: string) => {
    return new Promise<void>((resolve) => {
      const synth = window.speechSynthesis;
      const parts = sentences(speakable(text));
      if (!parts.length || sessionRef.current !== session) return resolve();
      setAgentState("speaking");
      synth.cancel();
      const voice = synth.getVoices().find((item) => item.name === session.voiceName);
      parts.forEach((part, index) => {
        const utterance = new SpeechSynthesisUtterance(part);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang ?? "en-IN";
        utterance.rate = 1.02;
        if (index === parts.length - 1) {
          utterance.onend = () => resolve();
          utterance.onerror = () => resolve();
        }
        synth.speak(utterance);
      });
      // Safety net: some browsers drop the final `end` event.
      window.setTimeout(resolve, 4000 + speakable(text).length * 90);
    });
  }, []);

  const showNote = useCallback((session: Session, note: LiveNote) => {
    window.clearTimeout(session.noteTimer);
    setCaption("");
    setLiveNote(note);
    session.noteTimer = window.setTimeout(() => sessionRef.current === session && setLiveNote(undefined), LIVE_NOTE_MS);
  }, []);

  // `listen` and `handle` call each other; a ref breaks the hook dependency cycle.
  const listenRef = useRef<(session: Session) => void>(() => undefined);

  const handle = useCallback(
    async (session: Session, heard: string, confidence: number) => {
      session.busy = true;
      session.silentRounds = 0;
      setAgentState("thinking");
      try {
        if (isUnclear(heard, confidence)) {
          showNote(session, { kind: "unclear", heard, message: UNCLEAR_REPLY });
          await speak(session, UNCLEAR_REPLY);
          return;
        }
        let reply;
        try {
          reply = await api.chat(heard, session.conversationId);
        } catch {
          if (sessionRef.current !== session) return;
          const message = "I couldn't get an answer just now. Please ask again.";
          showNote(session, { kind: "error", heard, message });
          await speak(session, message);
          return;
        }
        if (sessionRef.current !== session) return;
        if (reply.conversation_id) session.conversationId = reply.conversation_id;
        const route = routeReply(reply);
        if (route.kind === "answer") {
          setCaption("");
          setLiveNote(undefined);
          onAnswerRef.current({
            type: "answer",
            question: heard,
            answer: reply.answer,
            intent: reply.intent,
            insights: reply.insights,
            ai: reply.ai,
            conversation_id: reply.conversation_id,
          });
          await speak(session, reply.answer);
          return;
        }
        showNote(session, { kind: route.notice, heard, message: reply.answer });
        await speak(session, reply.answer);
        if (route.ends && sessionRef.current === session) {
          finish(endedMessage("user_goodbye"), "info");
        }
      } finally {
        session.busy = false;
        if (sessionRef.current === session) listenRef.current(session);
      }
    },
    [finish, showNote, speak],
  );

  const listen = useCallback(
    (session: Session) => {
      if (sessionRef.current !== session || session.busy || mutedRef.current) return;
      const Ctor = recognitionCtor();
      if (!Ctor) return finish("This browser can't listen for voice. Typing still works.", "error");
      const recognition = new Ctor();
      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      let handled = false;
      let heardSomething = false;

      recognition.onresult = (event) => {
        if (sessionRef.current !== session) return;
        let text = "";
        let final: RecognitionAlternative | undefined;
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          text += result[0].transcript;
          if (result.isFinal) final = result[0];
        }
        if (text.trim()) heardSomething = true;
        setCaption(text.trim().slice(-160));
        if (final && !handled) {
          handled = true;
          recognition.stop();
          void handle(session, text.trim(), final.confidence);
        }
      };
      recognition.onerror = (event) => {
        if (sessionRef.current !== session) return;
        const message = recognitionErrorMessage(event.error);
        if (message) {
          handled = true;
          finish(message, "error");
        }
      };
      recognition.onend = () => {
        if (sessionRef.current !== session || handled || session.busy || mutedRef.current) return;
        if (!heardSomething) session.silentRounds += 1;
        if (session.silentRounds >= MAX_SILENT_ROUNDS) {
          finish(endedMessage("idle"), "info");
          return;
        }
        listenRef.current(session); // nothing final yet: keep listening
      };

      session.recognition = recognition;
      setAgentState("listening");
      try {
        recognition.start();
      } catch {
        // Already started (rapid restarts): the running round will continue.
      }
    },
    [finish, handle],
  );
  useEffect(() => {
    listenRef.current = listen;
  }, [listen]);

  const start = useCallback(
    async ({ voice, conversationId }: { voice?: string; conversationId?: string }) => {
      if (sessionRef.current || status !== "idle") return;
      setNotice(undefined);
      const support = browserVoiceSupport({
        isSecureContext: window.isSecureContext,
        hasRecognition: !!recognitionCtor(),
        hasSynthesis: "speechSynthesis" in window,
      });
      if (!support.ok) {
        setNotice({ tone: "error", text: support.reason });
        return;
      }
      // Ask for the microphone up front, so a denied permission gets a clear message.
      setStatus("requesting-mic");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (error) {
        resetUi();
        setNotice({ tone: "error", text: micErrorMessage(error) });
        return;
      }
      const session: Session = { conversationId, voiceName: voice, silentRounds: 0, busy: true };
      sessionRef.current = session;
      session.limitTimer = window.setTimeout(() => {
        if (sessionRef.current === session) finish(endedMessage("time_limit"), "info");
      }, SESSION_LIMIT_MS);
      setStatus("live");
      setStartedAt(Date.now());
      await speak(session, GREETING_REPLY);
      session.busy = false;
      listen(session);
    },
    [finish, listen, resetUi, speak, status],
  );

  const toggleMute = useCallback(async () => {
    const session = sessionRef.current;
    if (!session) return;
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    if (next) {
      session.recognition?.abort();
      session.recognition = undefined;
      setCaption("");
    } else {
      session.silentRounds = 0;
      listen(session);
    }
  }, [listen]);

  // Never leave the microphone listening when the component goes away.
  useEffect(
    () => () => {
      const session = sessionRef.current;
      sessionRef.current = null;
      halt(session);
    },
    [halt],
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
    audioBlocked: false,
    startedAt,
    start,
    stop,
    toggleMute,
    unlockAudio: useCallback(async () => undefined, []),
  };
}
