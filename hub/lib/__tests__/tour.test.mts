import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isTourQuestion, TOUR_QUESTION } from "../tour.ts";

describe("isTourQuestion", () => {
  it("opens the tour for feature-testing questions", () => {
    for (const question of [TOUR_QUESTION, "how can I try the new features", "what's new?", "Whats new", "check features"]) {
      assert.equal(isTourQuestion(question), true, question);
    }
  });

  it("leaves finance questions to the engine", () => {
    for (const question of ["What is my runway?", "How much did I spend on food?", "Show category breakup"]) {
      assert.equal(isTourQuestion(question), false, question);
    }
  });
});
