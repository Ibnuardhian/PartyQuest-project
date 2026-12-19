import { describe, expect, it } from "vitest";
import { createTtsBudget, ttsDailyBudgetLimit } from "@/games/werewolf/server/tts-budget";

describe("ttsDailyBudgetLimit", () => {
  it("uses TTS_DAILY_BUDGET when it's a positive number", () => {
    expect(ttsDailyBudgetLimit({ TTS_DAILY_BUDGET: "500" })).toBe(500);
  });
  it("falls back to a sane default when unset or invalid", () => {
    expect(ttsDailyBudgetLimit({})).toBeGreaterThan(0);
    expect(ttsDailyBudgetLimit({ TTS_DAILY_BUDGET: "0" })).toBeGreaterThan(0);
    expect(ttsDailyBudgetLimit({ TTS_DAILY_BUDGET: "-5" })).toBeGreaterThan(0);
    expect(ttsDailyBudgetLimit({ TTS_DAILY_BUDGET: "not-a-number" })).toBeGreaterThan(0);
  });
});

describe("createTtsBudget", () => {
  it("shares one counter across every caller, regardless of which route calls it", () => {
    const budget = createTtsBudget(2);
    const start = 1_000_000;
    expect(budget.allow(start)).toBe(true);
    expect(budget.allow(start + 1)).toBe(true);
    expect(budget.allow(start + 2)).toBe(false);
  });
  it("frees up again after the window (a day) passes", () => {
    const budget = createTtsBudget(1);
    expect(budget.allow(0)).toBe(true);
    expect(budget.allow(1000)).toBe(false);
    expect(budget.allow(24 * 60 * 60 * 1000 + 1)).toBe(true);
  });
});
