/**
 * Browser voice chat: pure helpers for the free, serverless voice mode.
 *
 * When no LiveKit voice agent is configured, voice chat runs entirely in the
 * browser: the Web Speech API listens, the same verified `/intelligence/chat`
 * endpoint answers, and speech synthesis reads the answer aloud. No speech
 * server, no API key, no cost. No browser imports here, so every branch is
 * unit-tested in node.
 */

import type { ChatResponse } from "./api";
import type { NoticeKind } from "./voice";

/** Spoken when the browser heard something it couldn't make into words. */
export const UNCLEAR_REPLY = "Sorry, I didn't catch that. Could you say it again?";
/** Spoken when a call starts. */
export const GREETING_REPLY = "Hi! I'm listening. Ask me anything about your money.";
/** End the call after this many listening rounds in a row with no speech (about 8 s each). */
export const MAX_SILENT_ROUNDS = 4;
/** Below this, a non-zero recognition confidence counts as unclear. */
export const MIN_CONFIDENCE = 0.35;

export type BrowserSupportEnv = {
  isSecureContext: boolean;
  hasRecognition: boolean;
  hasSynthesis: boolean;
};

/** Browser voice needs HTTPS (or localhost), speech recognition and speech synthesis. */
export function browserVoiceSupport(env: BrowserSupportEnv): { ok: true } | { ok: false; reason: string } {
  if (!env.isSecureContext) {
    return { ok: false, reason: "Voice chat needs a secure (https) connection." };
  }
  if (!env.hasRecognition || !env.hasSynthesis) {
    return { ok: false, reason: "This browser can't do voice chat. Try Chrome or Edge, or type your question." };
  }
  return { ok: true };
}

/** True when what the browser heard can't be a question worth sending. */
export function isUnclear(transcript: string, confidence: number): boolean {
  const words = transcript.trim().match(/[a-zऀ-ॿ]+/gi) ?? [];
  if (words.length === 0) return true;
  // Chrome reports 0 when it doesn't score a result; only a real low score is unclear.
  return confidence > 0 && confidence < MIN_CONFIDENCE && words.length <= 2;
}

export type ReplyRoute =
  | { kind: "answer" }
  | { kind: "notice"; notice: NoticeKind; ends: boolean };

/**
 * Where a chat reply goes. Only verified answers from the user's data become
 * chat entries; greetings, closings, refusals and blocks are spoken and shown
 * briefly in the voice bar. A thank-you or goodbye also ends the call.
 */
export function routeReply(reply: Pick<ChatResponse, "intent" | "ai">): ReplyRoute {
  const mode = reply.ai?.mode;
  if (mode === "smalltalk") {
    return { kind: "notice", notice: "smalltalk", ends: reply.intent === "thanks" || reply.intent === "goodbye" };
  }
  if (mode === "out_of_scope" || reply.intent === "out_of_scope") {
    return { kind: "notice", notice: "out_of_scope", ends: false };
  }
  if (mode === "blocked" || reply.intent === "safety_block") {
    return { kind: "notice", notice: "blocked", ends: false };
  }
  return { kind: "answer" };
}

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Rewrite an answer so a speech engine reads it naturally. */
export function speakable(text: string): string {
  return text
    .replace(/\*\*|__|`/g, "")
    .replace(/₹\s?(-?[\d,]+(?:\.\d+)?)/g, "$1 rupees")
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (match, y: string, m: string, d: string) => {
      const month = MONTHS[Number(m) - 1];
      return month ? `${Number(d)} ${month} ${y}` : match;
    })
    .replace(/\s&\s/g, " and ")
    .replace(/(\d)\s?%/g, "$1 percent")
    .replace(/\s+/g, " ")
    .trim();
}

/** Split a reply into sentences, so long answers don't hit the browser's utterance limits. */
export function sentences(text: string, maxChars = 220): string[] {
  const parts = text.match(/[^.!?]+[.!?]*(?:\s+|$)/g) ?? [text];
  const out: string[] = [];
  for (const raw of parts) {
    const part = raw.trim();
    if (!part) continue;
    if (part.length <= maxChars) {
      out.push(part);
      continue;
    }
    // Over-long sentence: break at commas, then hard-wrap.
    let current = "";
    for (const piece of part.split(/(?<=,)\s+/)) {
      if ((current + " " + piece).trim().length > maxChars && current) {
        out.push(current.trim());
        current = piece;
      } else {
        current = `${current} ${piece}`;
      }
    }
    if (current.trim()) out.push(current.trim());
  }
  return out;
}

export type VoiceLike = { name: string; lang: string; localService?: boolean };

/**
 * Up to four English voices to offer, best first: Indian English, then the
 * higher-quality "Natural"/"Google" voices, then any other English voice.
 */
export function rankVoices(voices: VoiceLike[], limit = 4): VoiceLike[] {
  const score = (voice: VoiceLike) => {
    const lang = voice.lang.toLowerCase().replace("_", "-");
    const name = voice.name.toLowerCase();
    let points = 0;
    if (lang === "en-in") points += 4;
    else if (lang === "en-gb" || lang === "en-us") points += 2;
    if (name.includes("natural") || name.includes("online")) points += 3;
    if (name.includes("google")) points += 2;
    return points;
  };
  const seen = new Set<string>();
  return voices
    .filter((voice) => voice.lang.toLowerCase().startsWith("en"))
    .filter((voice) => (seen.has(voice.name) ? false : (seen.add(voice.name), true)))
    .map((voice, index) => ({ voice, index, points: score(voice) }))
    .sort((a, b) => b.points - a.points || a.index - b.index)
    .slice(0, limit)
    .map((item) => item.voice);
}

/** A short label for a voice in the voice menu, e.g. "English (India)". */
export function voiceStyle(lang: string): string {
  const region: Record<string, string> = {
    "en-in": "English (India)",
    "en-gb": "English (UK)",
    "en-us": "English (US)",
    "en-au": "English (Australia)",
  };
  return region[lang.toLowerCase().replace("_", "-")] ?? "English";
}

/** A friendly message for a speech-recognition error code, or null to ignore it. */
export function recognitionErrorMessage(code: string): string | null {
  switch (code) {
    case "no-speech":
    case "aborted":
      return null;
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow it in your browser's site settings, then tap the mic again.";
    case "audio-capture":
      return "No microphone was found. Connect one, then tap the mic again.";
    case "network":
      return "Voice chat lost its connection to the browser's speech service. Check your internet, then tap the mic again.";
    case "language-not-supported":
      return "This browser can't listen in English here. Typing still works.";
    default:
      return "Voice chat stopped unexpectedly. Tap the mic to try again.";
  }
}
