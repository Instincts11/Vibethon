/**
 * Voice chat: pure helpers shared by the LiveKit hook and the chat UI.
 * No browser or LiveKit imports, so every branch is unit-tested in node.
 */

import type { ChatResponse } from "./api";

/** Text-stream topic the voice agent publishes answers and session events on. */
export const VOICE_TOPIC = "fintwin.voice";
/** LiveKit's standard topic for live transcriptions. */
export const TRANSCRIPTION_TOPIC = "lk.transcription";
/** How long to wait for the agent to join before giving up. */
export const AGENT_JOIN_TIMEOUT_MS = 20_000;
export const VOICE_PREF_KEY = "fintwin.voice_name";

export type VoiceStatus =
  | "idle"
  | "requesting-mic"
  | "connecting"
  | "waiting-agent"
  | "live"
  | "reconnecting"
  | "ending";

/** LiveKit agent states, from the agent's `lk.agent.state` attribute. */
export type AgentState = "initializing" | "idle" | "listening" | "thinking" | "speaking";

export type VoiceAnswerEvent = {
  type: "answer";
  question: string;
  answer: string;
  intent?: string;
  insights: string[];
  ai?: ChatResponse["ai"];
  conversation_id?: string | null;
};
/**
 * Why a spoken turn did NOT produce a chat entry. Notices are spoken by the agent
 * and shown briefly in the voice bar; only verified answers reach the chat.
 */
export type NoticeKind = "smalltalk" | "unclear" | "out_of_scope" | "blocked" | "error";
export type VoiceNoticeEvent = { type: "notice"; kind: NoticeKind; heard: string; message: string; code?: string };
export type VoiceEndedEvent = { type: "ended"; reason: string };
export type VoiceEvent = VoiceAnswerEvent | VoiceNoticeEvent | VoiceEndedEvent;

const NOTICE_KINDS: readonly NoticeKind[] = ["smalltalk", "unclear", "out_of_scope", "blocked", "error"];
/** How long a notice stays in the voice bar. */
export const LIVE_NOTE_MS = 6000;

const str = (value: unknown): value is string => typeof value === "string";

/** Validate an agent event. Anything malformed is dropped, never rendered. */
export function parseVoiceEvent(raw: string): VoiceEvent | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const event = data as Record<string, unknown>;
  switch (event.type) {
    case "answer": {
      if (!str(event.question) || !str(event.answer) || !event.answer.trim()) return null;
      const ai = event.ai && typeof event.ai === "object" ? (event.ai as ChatResponse["ai"]) : undefined;
      return {
        type: "answer",
        question: event.question,
        answer: event.answer,
        intent: str(event.intent) ? event.intent : undefined,
        insights: Array.isArray(event.insights) ? event.insights.filter(str).slice(0, 5) : [],
        ai,
        conversation_id: str(event.conversation_id) ? event.conversation_id : null,
      };
    }
    case "notice": {
      if (!str(event.message) || !event.message.trim()) return null;
      const kind = NOTICE_KINDS.find((k) => k === event.kind) ?? "error";
      return {
        type: "notice",
        kind,
        heard: str(event.heard) ? event.heard : "",
        message: event.message,
        ...(str(event.code) ? { code: event.code } : {}),
      };
    }
    // Older agents sent these; they are notices too, never chat entries.
    case "smalltalk":
      return str(event.answer)
        ? { type: "notice", kind: "smalltalk", heard: str(event.question) ? event.question : "", message: event.answer }
        : null;
    case "error":
      return str(event.message)
        ? {
            type: "notice",
            kind: "error",
            heard: str(event.question) ? event.question : "",
            message: event.message,
            code: str(event.code) ? event.code : "unknown",
          }
        : null;
    case "ended":
      return { type: "ended", reason: str(event.reason) ? event.reason : "unknown" };
    default:
      return null;
  }
}

/** Short label for a notice in the voice bar; null for small talk (the reply says it all). */
export function noticeLabel(kind: NoticeKind): string | null {
  switch (kind) {
    case "unclear":
      return "Didn't catch that";
    case "out_of_scope":
      return "Outside FinTwin's scope";
    case "blocked":
      return "Can't help with that";
    case "error":
      return "Couldn't answer";
    default:
      return null;
  }
}

export type SupportEnv = {
  isSecureContext?: boolean;
  hasGetUserMedia?: boolean;
  hasWebRTC?: boolean;
};

/** Can this browser do voice at all? Checked before asking for the microphone. */
export function voiceSupport(env: SupportEnv): { ok: true } | { ok: false; reason: string } {
  if (env.isSecureContext === false) {
    return { ok: false, reason: "Voice chat needs a secure (https) connection. Open FinTwin over https to talk." };
  }
  if (!env.hasGetUserMedia) {
    return { ok: false, reason: "This browser can't use a microphone here. Try the latest Chrome, Edge, Safari or Firefox." };
  }
  if (!env.hasWebRTC) {
    return { ok: false, reason: "This browser doesn't support real-time audio (WebRTC). Try the latest Chrome, Edge, Safari or Firefox." };
  }
  return { ok: true };
}

/** Explain a getUserMedia failure in plain words. */
export function micErrorMessage(error: unknown): string {
  const name = error && typeof error === "object" && "name" in error ? String((error as { name: unknown }).name) : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "Microphone access is blocked. Allow the microphone for this site in your browser's address bar, then try again.";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return "No microphone was found. Connect one (or check your system sound settings) and try again.";
    case "NotSupportedError":
    case "TypeError":
      return "This browser can't use a microphone here. Open FinTwin directly in Chrome, Edge, Safari or Firefox and try again.";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "Your microphone is busy or unavailable. Close other apps using it (calls, recorders) and try again.";
    default:
      return "Couldn't start the microphone. Check your sound settings and try again.";
  }
}

/** Why the agent ended the session, as a calm notice (not an error). */
export function endedMessage(reason: string): string {
  switch (reason) {
    case "user_goodbye":
      return "Thanks for chatting with FinTwin! Come back anytime: tap the mic to talk again.";
    case "time_limit":
      return "Voice chat reached its time limit. Tap the mic to start a new session.";
    case "idle":
      return "Voice chat closed after a quiet spell. Tap the mic whenever you need me.";
    case "session_expired":
      return "Your voice session expired. Tap the mic to start again.";
    case "speech_quota":
      return "Voice replies paused: the Gemini speech quota is used up for now. Your answer is in the chat, and typing still works.";
    case "speech_unavailable":
      return "Voice replies stopped working, so voice chat closed. Your answer is in the chat, and typing still works.";
    case "listening_unavailable":
      return "Voice chat couldn't keep listening, so it closed. Typing still works.";
    default:
      return "Voice chat ended.";
  }
}

/** Ends caused by a failing speech service are errors; the rest are calm notices. */
export function endedTone(reason: string): "error" | "info" {
  return reason.startsWith("speech_") || reason === "listening_unavailable" ? "error" : "info";
}

/**
 * Message for an unexpected disconnect, keyed by LiveKit's DisconnectReason
 * name. `null` means the disconnect was expected and needs no message.
 */
export function disconnectMessage(reason: string | undefined): string | null {
  switch (reason) {
    case "CLIENT_INITIATED":
      return null;
    case "ROOM_DELETED":
    case "ROOM_CLOSED":
      return "The voice session closed.";
    case "DUPLICATE_IDENTITY":
      return "Voice chat was opened in another tab or window, so this one was closed.";
    case "PARTICIPANT_REMOVED":
      return "You were removed from the voice session.";
    case "JOIN_FAILURE":
    case "SIGNAL_CLOSE":
    case "CONNECTION_TIMEOUT":
    case "MEDIA_FAILURE":
      return "The voice connection dropped and couldn't recover. Check your network and try again.";
    default:
      return "Voice chat disconnected. Tap the mic to try again.";
  }
}

/** A failed connect: network/firewall issues are the usual cause. */
export function connectErrorMessage(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error ?? "");
  const detail = error && typeof error === "object" ? (error as { reasonName?: unknown; status?: unknown }) : {};
  // LiveKit refused the token: a server-side key problem, not the user's network.
  if (detail.reasonName === "NotAllowed" || detail.status === 401 || detail.status === 403) {
    return "The voice service turned this session down. Please try again later; if it keeps happening, the server's voice keys need checking.";
  }
  if (/failed to fetch|networkerror|load failed/i.test(text)) {
    return "Couldn't reach FinTwin to start voice chat. Check that you're online and try again.";
  }
  if (/not configured/i.test(text)) return "Voice chat isn't set up on this server yet. Typing still works.";
  if (/too many/i.test(text)) return text;
  if (/sign in|session expired/i.test(text)) return "Please sign in again to use voice chat.";
  if (/could not establish|websocket|pc connection|signal|timed? ?out/i.test(text)) {
    return "Couldn't connect to the voice service. A firewall or VPN may be blocking real-time audio; try another network.";
  }
  return "Couldn't start voice chat. Please try again.";
}

export function statusLabel(status: VoiceStatus, agent: AgentState | undefined): string {
  switch (status) {
    case "requesting-mic":
      return "Waiting for microphone permission…";
    case "connecting":
      return "Connecting…";
    case "waiting-agent":
      return "Starting your assistant…";
    case "reconnecting":
      return "Connection lost, reconnecting…";
    case "ending":
      return "Ending…";
    case "live":
      if (agent === "speaking") return "Speaking";
      if (agent === "thinking") return "Checking your records…";
      if (agent === "listening" || agent === "idle") return "Listening";
      return "Starting your assistant…";
    default:
      return "";
  }
}

export function formatElapsed(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function pickVoice(saved: string | null | undefined, available: string[], fallback: string): string {
  return saved && available.includes(saved) ? saved : available.includes(fallback) ? fallback : (available[0] ?? fallback);
}
