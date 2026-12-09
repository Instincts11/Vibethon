import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  connectErrorMessage,
  disconnectMessage,
  endedMessage,
  endedTone,
  formatElapsed,
  micErrorMessage,
  noticeLabel,
  parseVoiceEvent,
  pickVoice,
  statusLabel,
  voiceSupport,
} from "../voice.ts";

describe("parseVoiceEvent", () => {
  it("accepts a verified answer and caps insights", () => {
    const event = parseVoiceEvent(
      JSON.stringify({
        type: "answer",
        question: "How much did I save?",
        answer: "You saved ₹8,200.",
        insights: ["a", "b", 3, "c", "d", "e", "f"],
        ai: { mode: "deterministic", provider: null },
        conversation_id: "c1",
      }),
    );
    assert.equal(event?.type, "answer");
    if (event?.type !== "answer") return;
    assert.deepEqual(event.insights, ["a", "b", "c", "d", "e"]);
    assert.equal(event.conversation_id, "c1");
    assert.equal(event.ai?.mode, "deterministic");
  });

  it("parses notices and endings", () => {
    assert.deepEqual(
      parseVoiceEvent('{"type":"notice","kind":"out_of_scope","heard":"weather?","message":"I can only answer..."}'),
      { type: "notice", kind: "out_of_scope", heard: "weather?", message: "I can only answer..." },
    );
    assert.deepEqual(parseVoiceEvent('{"type":"notice","kind":"error","heard":"q","message":"m","code":"unavailable"}'), {
      type: "notice",
      kind: "error",
      heard: "q",
      message: "m",
      code: "unavailable",
    });
    // An unknown kind is treated as an error notice, never as an answer.
    const odd = parseVoiceEvent('{"type":"notice","kind":"answer","message":"x"}');
    assert.equal(odd?.type === "notice" ? odd.kind : null, "error");
    assert.deepEqual(parseVoiceEvent('{"type":"ended","reason":"idle"}'), { type: "ended", reason: "idle" });
  });

  it("reads older small talk and error events as notices, not chat entries", () => {
    assert.deepEqual(parseVoiceEvent('{"type":"smalltalk","question":"hi","answer":"Hello!"}'), {
      type: "notice",
      kind: "smalltalk",
      heard: "hi",
      message: "Hello!",
    });
    assert.deepEqual(parseVoiceEvent('{"type":"error","message":"Try again"}'), {
      type: "notice",
      kind: "error",
      heard: "",
      message: "Try again",
      code: "unknown",
    });
  });

  it("drops anything malformed", () => {
    for (const raw of [
      "not json",
      "null",
      "[]",
      '{"type":"answer","question":"q"}',
      '{"type":"answer","question":"q","answer":"   "}',
      '{"type":"error"}',
      '{"type":"smalltalk","question":"q","answer":2}',
      '{"type":"notice","kind":"unclear"}',
      '{"type":"notice","kind":"unclear","message":"   "}',
      '{"type":"exec","cmd":"rm"}',
    ]) {
      assert.equal(parseVoiceEvent(raw), null, raw);
    }
  });
});

describe("noticeLabel", () => {
  it("labels every notice that isn't small talk", () => {
    assert.equal(noticeLabel("unclear"), "Didn't catch that");
    assert.equal(noticeLabel("out_of_scope"), "Outside FinTwin's scope");
    assert.equal(noticeLabel("blocked"), "Can't help with that");
    assert.equal(noticeLabel("error"), "Couldn't answer");
    assert.equal(noticeLabel("smalltalk"), null);
  });
});

describe("voiceSupport", () => {
  it("requires a secure context, getUserMedia and WebRTC", () => {
    assert.deepEqual(voiceSupport({ isSecureContext: true, hasGetUserMedia: true, hasWebRTC: true }), { ok: true });
    const insecure = voiceSupport({ isSecureContext: false, hasGetUserMedia: true, hasWebRTC: true });
    assert.equal(insecure.ok, false);
    assert.match(!insecure.ok ? insecure.reason : "", /https/);
    assert.equal(voiceSupport({ isSecureContext: true, hasGetUserMedia: false, hasWebRTC: true }).ok, false);
    assert.equal(voiceSupport({ isSecureContext: true, hasGetUserMedia: true, hasWebRTC: false }).ok, false);
  });
});

describe("micErrorMessage", () => {
  it("explains each getUserMedia failure", () => {
    assert.match(micErrorMessage({ name: "NotAllowedError" }), /blocked/);
    assert.match(micErrorMessage({ name: "NotFoundError" }), /No microphone/);
    assert.match(micErrorMessage({ name: "NotReadableError" }), /busy/);
    assert.match(micErrorMessage({ name: "NotSupportedError" }), /can't use a microphone/);
    assert.match(micErrorMessage(new Error("??")), /Couldn't start the microphone/);
    assert.match(micErrorMessage(undefined), /Couldn't start the microphone/);
  });
});

describe("session end and disconnect messages", () => {
  it("explains why the agent ended the session", () => {
    assert.match(endedMessage("time_limit"), /time limit/);
    assert.match(endedMessage("idle"), /quiet/);
    assert.match(endedMessage("session_expired"), /expired/);
    assert.match(endedMessage("user_goodbye"), /Come back anytime/);
    assert.equal(endedMessage("whatever"), "Voice chat ended.");
    assert.match(endedMessage("speech_quota"), /quota/);
    assert.match(endedMessage("speech_quota"), /answer is in the chat/);
    assert.equal(endedTone("speech_quota"), "error");
    assert.equal(endedTone("speech_unavailable"), "error");
    assert.equal(endedTone("user_goodbye"), "info");
    assert.equal(endedTone("time_limit"), "info");
  });

  it("is silent for a user-initiated disconnect only", () => {
    assert.equal(disconnectMessage("CLIENT_INITIATED"), null);
    assert.match(disconnectMessage("DUPLICATE_IDENTITY") ?? "", /another tab/);
    assert.match(disconnectMessage("SIGNAL_CLOSE") ?? "", /network/);
    assert.match(disconnectMessage(undefined) ?? "", /disconnected/);
  });

  it("maps connect failures to actionable messages", () => {
    assert.match(connectErrorMessage(new TypeError("Failed to fetch")), /online/);
    assert.match(connectErrorMessage(new Error("Voice chat is not configured on this server.")), /isn't set up/);
    assert.equal(connectErrorMessage(new Error("Too many attempts. Try again in 30s.")), "Too many attempts. Try again in 30s.");
    assert.match(connectErrorMessage(new Error("could not establish pc connection")), /firewall/);
    assert.match(connectErrorMessage("weird"), /Please try again/);
    const refused = Object.assign(new Error("could not establish signal connection"), { reasonName: "NotAllowed", status: 401 });
    assert.match(connectErrorMessage(refused), /turned this session down/);
  });
});

describe("labels and formatting", () => {
  it("labels the live agent state", () => {
    assert.equal(statusLabel("live", "speaking"), "Speaking");
    assert.equal(statusLabel("live", "listening"), "Listening");
    assert.match(statusLabel("live", "thinking"), /records/);
    assert.match(statusLabel("reconnecting", "listening"), /reconnecting/);
    assert.equal(statusLabel("idle", undefined), "");
  });

  it("formats elapsed time", () => {
    assert.equal(formatElapsed(0), "0:00");
    assert.equal(formatElapsed(65.9), "1:05");
    assert.equal(formatElapsed(-3), "0:00");
  });

  it("keeps a saved voice only if the server still offers it", () => {
    assert.equal(pickVoice("Puck", ["Kore", "Puck"], "Kore"), "Puck");
    assert.equal(pickVoice("Gone", ["Kore", "Puck"], "Kore"), "Kore");
    assert.equal(pickVoice(null, ["Puck"], "Kore"), "Puck");
  });
});
