import { describe, expect, it } from "vitest";
import { countdownText, DEPOSIT_COUNTDOWN_MS, depositDeadline, parseDepositAmount } from "@/lib/deposit";

describe("Simulated deposit instructions", () => {
  it("starts a thirty-minute countdown and expires at zero", () => {
    const start = 1_800_000_000_000;
    expect(DEPOSIT_COUNTDOWN_MS).toBe(1_800_000);
    expect(depositDeadline(start) - start).toBe(1_800_000);
    expect(countdownText(depositDeadline(start) - start)).toBe("30:00");
    expect(countdownText(0)).toBe("00:00");
    expect(countdownText(-1)).toBe("00:00");
  });

  it("accepts only positive cent amounts up to one million dollars", () => {
    expect(parseDepositAmount("25.50")).toBe(25.5);
    expect(parseDepositAmount(1_000_000)).toBe(1_000_000);
    for (const value of [0, -1, 1_000_000.01, 1.001, Number.POSITIVE_INFINITY, "not-a-number"]) {
      expect(parseDepositAmount(value)).toBeNull();
    }
  });
});
