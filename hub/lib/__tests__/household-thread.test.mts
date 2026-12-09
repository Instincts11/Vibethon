import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { matchEntry, nextEntry, replyTo, score, type ThreadDataset } from "../household-thread.ts";

const dataset = JSON.parse(
  readFileSync(new URL("../data/household-thread.json", import.meta.url), "utf8"),
) as ThreadDataset;
const ids = (...list: string[]) => new Set(list);

describe("household thread dataset", () => {
  it("has unique ids, a question, keywords and an answer for every entry", () => {
    assert.ok(dataset.entries.length >= 6);
    assert.equal(new Set(dataset.entries.map((entry) => entry.id)).size, dataset.entries.length);
    for (const entry of dataset.entries) {
      assert.ok(entry.question.endsWith("?"), entry.id);
      assert.ok(entry.keywords.length > 0, entry.id);
      assert.ok(entry.answer.length > 20, entry.id);
    }
    assert.ok(dataset.fallback.length > 0);
  });

  it("answers its own suggested questions with themselves", () => {
    for (const entry of dataset.entries) {
      assert.equal(matchEntry(entry.question, dataset.entries)?.id, entry.id, entry.question);
    }
  });

  it("keeps the money consistent: goals still need less than last month's surplus", () => {
    const goals = dataset.entries.find((entry) => entry.id === "goals")!;
    assert.match(goals.answer, /₹81,616/);
    assert.equal(20000 - 12000 + (60000 - 30000) + (50000 - 15000), 73000);
    assert.match(goals.answer, /₹73,000/);
  });
});

describe("matching", () => {
  it("matches whole words, not fragments", () => {
    const spending = dataset.entries[0];
    assert.equal(score("how much did we spend", spending) > 0, true);
    assert.equal(score("spendthrift", spending), 0);
  });

  it("routes typical household questions", () => {
    const cases: [string, string][] = [
      ["what did we spend in total?", "spending"],
      ["where does our money go", "biggest"],
      ["any strange charges?", "unusual"],
      ["when is the electricity bill due", "bills"],
      ["how is the laptop goal going", "goals"],
      ["can we afford a holiday", "goa"],
      ["what if I lose my job", "job-loss"],
      ["what are we worth", "net-worth"],
      ["are we doing ok overall", "health"],
    ];
    for (const [question, id] of cases) {
      assert.equal(matchEntry(question, dataset.entries)?.id, id, question);
    }
  });

  it("prefers an entry not answered yet when scores tie", () => {
    const entries = [
      { id: "a", question: "A?", keywords: ["money"], answer: "first answer here" },
      { id: "b", question: "B?", keywords: ["money"], answer: "second answer here" },
    ];
    assert.equal(matchEntry("money", entries)?.id, "a");
    assert.equal(matchEntry("money", entries, ids("a"))?.id, "b");
  });
});

describe("replyTo", () => {
  it("answers from the dataset and suggests the next unanswered question", () => {
    const reply = replyTo("How much did we spend last month?", dataset, ids());
    assert.equal(reply.entry?.id, "spending");
    assert.equal(reply.answer, dataset.entries[0].answer);
    assert.equal(reply.next?.id, dataset.entries[1].id);
  });

  it("falls back politely to an unrelated question, and still suggests one", () => {
    const reply = replyTo("tell me a joke", dataset, ids("spending"));
    assert.equal(reply.entry, null);
    assert.equal(reply.answer, dataset.fallback);
    assert.equal(reply.next?.id, "biggest");
  });

  it("suggests nothing once every question is answered", () => {
    const all = ids(...dataset.entries.map((entry) => entry.id));
    assert.equal(nextEntry(dataset.entries, all), null);
    assert.equal(replyTo("net worth", dataset, all).next, null);
  });
});
