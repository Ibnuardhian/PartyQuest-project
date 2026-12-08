import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NineLivesPublicState, PlayerStats } from "@/games/nine-lives/contract";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { finalTitle, rankPlayers, trackBadge, trackRecord, TvLeaderboard } from "@/games/nine-lives/ui/final";
import { TvBoard } from "@/games/nine-lives/ui/tv-board";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const stat = (part: Partial<PlayerStats>): PlayerStats => ({ busts: 0, bustStreak: 0, bestBustStreak: 0, biggestGain: 0, pointsStolen: 0, ...part });
const over = (): NineLivesPublicState => {
  const pub = createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 }).public;
  return {
    ...pub,
    phase: "GAME_OVER",
    endReason: "hand-empty",
    winnerIds: ["p3"],
    players: pub.players.map((player, index) => ({ ...player, scoreCount: [5, 5, 21][index]! })),
    stats: { p1: stat({ busts: 5, bestBustStreak: 3, biggestGain: 6 }), p2: stat({ busts: 1, biggestGain: 25, pointsStolen: 9 }), p3: stat({ biggestGain: 13, pointsStolen: 4 }) },
  };
};

describe("final standings", () => {
  it("ranks by points with shared ranks and names the winner", () => {
    expect(rankPlayers(over()).map(({ player, rank }) => `${player.name}#${rank}`)).toEqual(["Citra#1", "Ayu#2", "Budi#2"]);
    expect(finalTitle(over())).toBe("Citra menang!");
    expect(finalTitle({ ...over(), winnerIds: ["p1", "p2"] })).toBe("Juara bersama");
    expect(finalTitle({ ...over(), endReason: "host-restart", winnerIds: [] })).toBe("Permainan diulang");
  });

  it("gives every track-record line a nickname, the strongest one to the category leader", () => {
    const lines = (id: string) => trackRecord(over(), id).map((line) => `${line.title}: ${line.text}`);
    expect(lines("p1")).toEqual(["Raja Petasan: Meledak 5x, paling sering", "Langganan Meledak: Meledak 3x berturut-turut", "Pemburu Pot: Rampasan terbesar 6 poin dalam 1 giliran"]);
    expect(lines("p2")).toEqual(["Sumbu Pendek: Meledak 1x", "Perampok: Rampasan terbesar 25 poin dalam 1 giliran (Tertinggi)", "Raja Copet: Mencuri 9 poin lawan"]);
    expect(lines("p3")).toEqual(["Kucing Sakti: Tidak pernah meledak", "Pemburu Pot: Rampasan terbesar 13 poin dalam 1 giliran", "Tangan Panjang: Mencuri 4 poin lawan"]);
    expect(trackRecord({ ...over(), stats: undefined }, "p1")).toEqual([]);
  });

  it("gives each player exactly one badge, the most telling one", () => {
    expect(trackBadge(over(), "p1")?.title).toBe("Raja Petasan");
    expect(trackBadge(over(), "p2")?.title).toBe("Perampok");
    expect(trackBadge(over(), "p3")?.title).toBe("Kucing Sakti");
    const html = renderToStaticMarkup(<TvLeaderboard pub={over()} />);
    expect(html.match(/class="nl-track-badge /g)).toHaveLength(3);
  });

  it("shows the leaderboard on the TV at game over", () => {
    const html = renderToStaticMarkup(<TvBoard pub={over()} now={null} />);
    expect(html).toContain("PERMAINAN SELESAI");
    expect(html).toContain("Citra menang!");
    expect(html).toContain("Raja Petasan");
    expect(html).toContain("Perampok");
    expect(html).not.toContain("Langganan Meledak");
    expect(html).toContain("(Tertinggi)");
    expect(html).toContain("is-winner");
    expect(renderToStaticMarkup(<TvLeaderboard pub={over()} />)).not.toContain("nl-tv-arena");
  });
});
