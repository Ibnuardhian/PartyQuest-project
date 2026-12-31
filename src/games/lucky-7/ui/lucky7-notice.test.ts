import { describe, expect, it } from "vitest";
import type { Lucky7PublicState } from "@/games/lucky-7/contract";
import { lucky7Notice } from "@/games/lucky-7/ui/lucky7-notice";

const seven = Array.from({ length: 7 }, (_, value) => ({ kind: "NUMBER", id: `n${value}`, value: value + 1, special: null }));
const table = (over: Record<string, unknown> = {}) => ({
  phase: "ROUND_OVER",
  winnerId: null,
  lastAction: { seq: 4, kind: "HIT", byPlayerId: "a", targetPlayerId: null },
  players: [{ id: "a", name: "Ayu", numberCards: seven }, { id: "b", name: "Budi", numberCards: [] }],
  ...over,
}) as unknown as Lucky7PublicState;

describe("lucky7Notice", () => {
  it("announces the +15 of whoever reached Lucky 7", () => {
    expect(lucky7Notice(table())?.text).toBe("Lucky 7! Skor Ayu +15");
  });

  it("names both players when the Brutal choice takes 15 from an opponent", () => {
    const lastAction = { seq: 5, kind: "LUCKY7_BONUS", byPlayerId: "a", targetPlayerId: "b" };
    expect(lucky7Notice(table({ lastAction }))?.text).toBe("Ayu memilih -15 poin untuk Budi");
  });

  it("waits for the table to settle: a seventh card still in flight sits in an earlier phase", () => {
    for (const phase of ["DRAWING", "PENDING_TARGET_PLAYER", "PENDING_TARGET_CARD"]) expect(lucky7Notice(table({ phase }))).toBeNull();
    expect(lucky7Notice(table({ phase: "GAME_OVER", winnerId: "a" }))?.text).toBe("Lucky 7! Skor Ayu +15");
  });

  it("stays quiet while the choice is open, without a Lucky 7, and after the host stops the game", () => {
    expect(lucky7Notice(table({ phase: "PENDING_BRUTAL_LUCKY7_CHOICE" }))).toBeNull();
    expect(lucky7Notice(table({ players: [{ id: "a", name: "Ayu", numberCards: seven.slice(1) }] }))).toBeNull();
    expect(lucky7Notice(table({ phase: "GAME_OVER" }))).toBeNull();
  });
});
