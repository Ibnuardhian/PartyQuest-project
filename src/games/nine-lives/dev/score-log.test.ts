import { describe, expect, it } from "vitest";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { describeNineLives } from "@/games/nine-lives/dev/score-log";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const base = (): NineLivesPublicState => createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 }).public;
const withPlayers = (pub: NineLivesPublicState, scores: number[]): NineLivesPublicState => ({ ...pub, players: pub.players.map((player, index) => ({ ...player, scoreCount: scores[index]! })) });

describe("describeNineLives", () => {
  it("starts with the opening scores", () => {
    expect(describeNineLives(null, base(), 0)[0]).toBe("Ronde baru. Skor awal: Ayu 4, Budi 4, Citra 4");
  });

  it("logs a standard bust with the exact points moved and the score changes", () => {
    const before = base();
    const after: NineLivesPublicState = { ...withPlayers(before, [4, 0, 13]), lastBust: { bustPlayerId: "p2", bustTotal: 11, receiverPlayerId: "p3", victimPlayerId: "p2", stolenScoreCards: 4, sweptDiscardCards: 9, superSteal: false } };
    const lines = describeNineLives(before, after, 0);
    expect(lines.some((line) => line.startsWith("BUST Budi di 11: rampasan biasa") && line.includes("Poin diambil 4, Pot disapu 9"))).toBe(true);
    expect(lines.some((line) => line.startsWith("Skor: Budi 4 -> 0 (-4), Citra 4 -> 13 (+9)"))).toBe(true);
  });

  it("flags a Rampas 9 pick the server made after the 10 s ran out", () => {
    const select: NineLivesPublicState = { ...base(), phase: "SUPER_STEAL_SELECT", activeSuperStealByPlayerId: "p1", phaseDeadlineAt: new Date(10_000).toISOString(), stealTargetIds: ["p2", "p3"] };
    const done: NineLivesPublicState = { ...base(), phase: "BUST_ANIMATION", lastBust: { bustPlayerId: "p2", bustTotal: 12, receiverPlayerId: "p1", victimPlayerId: "p3", stolenScoreCards: 4, sweptDiscardCards: 2, superSteal: true } };
    expect(describeNineLives(select, done, 11_000).find((line) => line.startsWith("BUST"))).toContain("waktu habis, dipilih otomatis");
    expect(describeNineLives(select, done, 5_000).find((line) => line.startsWith("BUST"))).toContain("dipilih pemain");
  });

  it("notes when Rampas 9 expires", () => {
    const armed: NineLivesPublicState = { ...base(), activeSuperStealByPlayerId: "p1" };
    expect(describeNineLives(armed, { ...base(), activeSuperStealByPlayerId: null }, 0)).toContain("Siaga Rampas 9 milik Ayu hangus (pemain berikutnya selamat).");
  });
});
