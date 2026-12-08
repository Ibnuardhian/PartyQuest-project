import { describe, expect, it } from "vitest";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { controllerNote } from "@/games/nine-lives/ui/online-game";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const base = (): NineLivesPublicState => createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 }).public;
const bust = (overrides: Partial<NonNullable<NineLivesPublicState["lastBust"]>> = {}): NineLivesPublicState => ({
  ...base(),
  phase: "BUST_ANIMATION",
  bustPlayerId: "p2",
  lastBust: { bustPlayerId: "p2", bustTotal: 12, receiverPlayerId: "p1", victimPlayerId: "p2", stolenScoreCards: 4, sweptDiscardCards: 3, superSteal: false, ...overrides },
});

describe("controllerNote (phone with a TV connected)", () => {
  it("says nothing while the game just plays", () => {
    expect(controllerNote(base(), "p1")).toBeNull();
  });

  it("tells the receiver what they won", () => {
    expect(controllerNote(bust(), "p1")).toEqual({ text: "Kamu dapat +7 poin dari ledakan Budi.", tone: "gain" });
  });

  it("tells the bust player what they lost", () => {
    expect(controllerNote(bust(), "p2")).toEqual({ text: "Kamu meledak di 12. Ayu merampas 4 poinmu.", tone: "loss" });
    expect(controllerNote(bust({ stolenScoreCards: 0 }), "p2")).toEqual({ text: "Kamu meledak di 12.", tone: "loss" });
  });

  it("tells a Rampas 9 victim who is not the bust player", () => {
    expect(controllerNote(bust({ victimPlayerId: "p3", stolenScoreCards: 9, superSteal: true }), "p3")).toEqual({ text: "Ayu merampas 9 poinmu.", tone: "loss" });
  });

  it("points everyone else to the TV", () => {
    expect(controllerNote(bust(), "p3")).toEqual({ text: "Budi meledak. Lihat TV.", tone: "info" });
  });

  it("names who is picking a Rampas 9 target, except to the picker", () => {
    const picking: NineLivesPublicState = { ...base(), phase: "SUPER_STEAL_SELECT", activeSuperStealByPlayerId: "p3" };
    expect(controllerNote(picking, "p1")).toEqual({ text: "Citra sedang memilih target Rampas 9. Lihat TV.", tone: "info" });
    expect(controllerNote(picking, "p3")).toBeNull();
  });
});
