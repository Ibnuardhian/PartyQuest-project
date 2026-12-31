import { describe, expect, it } from "vitest";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { flip7Notice } from "@/games/flip-7-vengeance/ui/flip7-notice";

const seven = Array.from({ length: 7 }, (_, value) => ({ kind: "NUMBER", id: `n${value}`, value: value + 1, special: null }));
const table = (over: Record<string, unknown> = {}) => ({
  phase: "ROUND_OVER",
  winnerId: null,
  lastAction: { seq: 4, kind: "HIT", byPlayerId: "a", targetPlayerId: null },
  players: [{ id: "a", name: "Ayu", numberCards: seven }, { id: "b", name: "Budi", numberCards: [] }],
  ...over,
}) as unknown as Flip7PublicState;

describe("flip7Notice", () => {
  it("announces the +15 of whoever reached Flip 7", () => {
    expect(flip7Notice(table())?.text).toBe("Flip 7! Skor Ayu +15");
  });

  it("names both players when the Brutal choice takes 15 from an opponent", () => {
    const lastAction = { seq: 5, kind: "FLIP7_BONUS", byPlayerId: "a", targetPlayerId: "b" };
    expect(flip7Notice(table({ lastAction }))?.text).toBe("Ayu memilih -15 poin untuk Budi");
  });

  it("waits for the table to settle: a seventh card still in flight sits in an earlier phase", () => {
    for (const phase of ["DRAWING", "PENDING_TARGET_PLAYER", "PENDING_TARGET_CARD"]) expect(flip7Notice(table({ phase }))).toBeNull();
    expect(flip7Notice(table({ phase: "GAME_OVER", winnerId: "a" }))?.text).toBe("Flip 7! Skor Ayu +15");
  });

  it("stays quiet while the choice is open, without a Flip 7, and after the host stops the game", () => {
    expect(flip7Notice(table({ phase: "PENDING_BRUTAL_FLIP7_CHOICE" }))).toBeNull();
    expect(flip7Notice(table({ players: [{ id: "a", name: "Ayu", numberCards: seven.slice(1) }] }))).toBeNull();
    expect(flip7Notice(table({ phase: "GAME_OVER" }))).toBeNull();
  });
});
