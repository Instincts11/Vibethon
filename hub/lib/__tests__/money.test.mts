import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatCompactINR, formatINR, moneyToneClass, signedINR } from "../money.ts";

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    assert.equal(formatINR(1234567), "₹12,34,567");
    assert.equal(formatINR("22000.00"), "₹22,000");
    assert.equal(formatINR(999), "₹999");
  });

  it("keeps decimals when asked and signs negatives", () => {
    assert.equal(formatINR(1234.5, 2), "₹1,234.50");
    assert.equal(formatINR(-17755.8), "-₹17,756");
  });

  it("never invents a number for missing or invalid input", () => {
    for (const value of [null, undefined, "", "abc", Number.NaN, Number.POSITIVE_INFINITY]) {
      assert.equal(formatINR(value as string | number | null | undefined), "—");
    }
  });
});

describe("formatCompactINR", () => {
  it("abbreviates lakhs and crores", () => {
    assert.equal(formatCompactINR(250000), "₹2.50L");
    assert.equal(formatCompactINR(31500000), "₹3.15Cr");
    assert.equal(formatCompactINR(8000), "₹8,000");
  });
});

describe("signedINR and moneyToneClass", () => {
  it("prefixes the sign and picks a tone", () => {
    assert.equal(signedINR(500), "+₹500");
    assert.equal(signedINR(-500), "-₹500");
    assert.equal(signedINR(0), "₹0");
    assert.match(moneyToneClass(-1), /rose/);
    assert.match(moneyToneClass(1), /emerald/);
    assert.match(moneyToneClass("x"), /slate/);
  });
});
