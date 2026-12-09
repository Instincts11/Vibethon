import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { greetingLine, greetingName, initials, timeGreeting } from "../greeting.ts";

describe("greeting", () => {
  it("follows the time of day", () => {
    assert.equal(timeGreeting(8), "Good morning");
    assert.equal(timeGreeting(12), "Good afternoon");
    assert.equal(timeGreeting(16), "Good afternoon");
    assert.equal(timeGreeting(17), "Good evening");
  });
  it("greets the user by name, or without one when signed out", () => {
    assert.equal(greetingLine(19, "Bhanu Priya"), "Good evening, Bhanu Priya!");
    assert.equal(greetingLine(9, "  Amal   V R "), "Good morning, Amal V R!");
    assert.equal(greetingLine(19, null), "Good evening!");
    assert.equal(greetingLine(19, "   "), "Good evening!");
  });
  it("falls back to the first name when the full name won't fit", () => {
    assert.equal(greetingName("Venkata Subramanian Krishnamurthy"), "Venkata");
  });
  it("makes avatar initials", () => {
    assert.equal(initials("Bhanu Priya"), "BP");
    assert.equal(initials("Amal V R"), "AR");
    assert.equal(initials("Priya"), "PR");
    assert.equal(initials(""), "");
  });
});
