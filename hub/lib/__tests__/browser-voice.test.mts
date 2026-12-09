import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  browserVoiceSupport,
  isUnclear,
  rankVoices,
  recognitionErrorMessage,
  routeReply,
  sentences,
  speakable,
  voiceStyle,
} from "../browser-voice.ts";

describe("browserVoiceSupport", () => {
  const ok = { isSecureContext: true, hasRecognition: true, hasSynthesis: true };
  it("works in a secure browser with both speech halves", () => {
    assert.deepEqual(browserVoiceSupport(ok), { ok: true });
  });
  it("needs https", () => {
    const result = browserVoiceSupport({ ...ok, isSecureContext: false });
    assert.equal(result.ok, false);
    assert.match(!result.ok ? result.reason : "", /https/);
  });
  it("suggests Chrome or Edge when recognition or synthesis is missing", () => {
    for (const env of [{ ...ok, hasRecognition: false }, { ...ok, hasSynthesis: false }]) {
      const result = browserVoiceSupport(env);
      assert.match(!result.ok ? result.reason : "", /Chrome or Edge/);
    }
  });
});

describe("isUnclear", () => {
  it("treats silence and symbols as unclear", () => {
    assert.equal(isUnclear("", 0.9), true);
    assert.equal(isUnclear("  ...  ", 0.9), true);
  });
  it("treats a short, low-confidence guess as unclear", () => {
    assert.equal(isUnclear("uh huh", 0.2), true);
  });
  it("keeps a clear question even when the browser gives no score", () => {
    assert.equal(isUnclear("What is my health score", 0), false);
  });
  it("keeps a longer question even at low confidence", () => {
    assert.equal(isUnclear("how much did I spend on food last month", 0.2), false);
  });
});

describe("routeReply", () => {
  it("sends verified answers to the chat", () => {
    assert.deepEqual(routeReply({ intent: "financial_health", ai: { mode: "deterministic", provider: null } }), {
      kind: "answer",
    });
    assert.deepEqual(routeReply({ intent: "net_worth", ai: { mode: "llm", provider: "groq" } }), { kind: "answer" });
  });
  it("keeps greetings out of the chat and keeps the call going", () => {
    assert.deepEqual(routeReply({ intent: "greeting", ai: { mode: "smalltalk", provider: null } }), {
      kind: "notice",
      notice: "smalltalk",
      ends: false,
    });
  });
  it("ends the call warmly on thanks or goodbye", () => {
    for (const intent of ["thanks", "goodbye"]) {
      assert.deepEqual(routeReply({ intent, ai: { mode: "smalltalk", provider: null } }), {
        kind: "notice",
        notice: "smalltalk",
        ends: true,
      });
    }
  });
  it("shows off-topic refusals and safety blocks only in the voice bar", () => {
    assert.equal(routeReply({ intent: "out_of_scope", ai: { mode: "out_of_scope", provider: null } }).kind, "notice");
    assert.deepEqual(routeReply({ intent: "safety_block", ai: { mode: "blocked", provider: null } }), {
      kind: "notice",
      notice: "blocked",
      ends: false,
    });
  });
});

describe("speakable", () => {
  it("reads rupees, dates, percentages and ampersands naturally", () => {
    assert.equal(speakable("You spent ₹18,969 on 2026-12-18."), "You spent 18,969 rupees on 18 December 2026.");
    assert.equal(speakable("Savings rate is 23% for food & dining"), "Savings rate is 23 percent for food and dining");
  });
  it("drops markdown emphasis", () => {
    assert.equal(speakable("**82** out of 100"), "82 out of 100");
  });
  it("leaves impossible dates alone", () => {
    assert.equal(speakable("2026-13-01"), "2026-13-01");
  });
});

describe("sentences", () => {
  it("splits into sentences", () => {
    assert.deepEqual(sentences("One. Two! Three?"), ["One.", "Two!", "Three?"]);
  });
  it("breaks an over-long sentence at commas", () => {
    const long = Array.from({ length: 12 }, (_, i) => `item number ${i} is here`).join(", ") + ".";
    const parts = sentences(long, 80);
    assert.ok(parts.length > 1);
    assert.ok(parts.every((part) => part.length <= 80));
    assert.equal(parts.join(" "), long);
  });
  it("returns nothing for empty text", () => {
    assert.deepEqual(sentences("   "), []);
  });
});

describe("rankVoices", () => {
  it("puts Indian English and natural voices first, English only, no duplicates", () => {
    const ranked = rankVoices([
      { name: "Hindi", lang: "hi-IN" },
      { name: "US Basic", lang: "en-US" },
      { name: "Microsoft Neerja Online (Natural)", lang: "en-IN" },
      { name: "Google UK English Female", lang: "en-GB" },
      { name: "US Basic", lang: "en-US" },
    ]);
    assert.deepEqual(
      ranked.map((voice) => voice.name),
      ["Microsoft Neerja Online (Natural)", "Google UK English Female", "US Basic"],
    );
  });
  it("offers at most four voices", () => {
    const many = Array.from({ length: 9 }, (_, i) => ({ name: `Voice ${i}`, lang: "en-US" }));
    assert.equal(rankVoices(many).length, 4);
  });
});

describe("voiceStyle and recognitionErrorMessage", () => {
  it("labels regions", () => {
    assert.equal(voiceStyle("en-IN"), "English (India)");
    assert.equal(voiceStyle("en_GB"), "English (UK)");
    assert.equal(voiceStyle("en-ZA"), "English");
  });
  it("ignores harmless recognition errors and explains the rest", () => {
    assert.equal(recognitionErrorMessage("no-speech"), null);
    assert.equal(recognitionErrorMessage("aborted"), null);
    assert.match(recognitionErrorMessage("not-allowed") ?? "", /Microphone access is blocked/);
    assert.match(recognitionErrorMessage("network") ?? "", /internet/);
    assert.match(recognitionErrorMessage("something-new") ?? "", /Tap the mic/);
  });
});
