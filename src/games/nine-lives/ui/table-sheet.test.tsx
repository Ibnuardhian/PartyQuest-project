import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { BustPanel, TableSheetBody } from "@/games/nine-lives/ui/table-sheet";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const base = (): NineLivesPublicState => createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 }).public;

describe("TableSheetBody", () => {
  it("marks the active, next, and just-played players and the direction strip", () => {
    const html = renderToStaticMarkup(<TableSheetBody pub={base()} viewerId="p1" now={null} />);
    expect(html).toContain("URUTAN GILIRAN: KE BAWAH");
    expect(html).toContain("AKTIF");
    expect(html).toContain("BERIKUTNYA");
    expect(html).not.toContain("MAIN TERAKHIR");
    expect(html).toContain("Kamu");
    expect(html).toContain("Sisa Deck");
  });

  it("flips the strip and arrows after a reverse, and turns the last role into a Rampas alert", () => {
    const html = renderToStaticMarkup(<TableSheetBody pub={{ ...base(), direction: -1, lastPlayedByPlayerId: "p2", activeSuperStealByPlayerId: "p2" }} viewerId="p1" now={null} />);
    expect(html).toContain("URUTAN KE ATAS");
    expect(html).toContain("↑");
    expect(html).toContain("SIAGA RAMPAS 9");
  });
});

describe("BustPanel", () => {
  const bustPub = (): NineLivesPublicState => ({ ...base(), phase: "BUST_ANIMATION", bustPlayerId: "p2", discardPileCount: 0, lastBust: { bustPlayerId: "p2", bustTotal: 14, receiverPlayerId: "p3", victimPlayerId: "p2", stolenScoreCards: 4, sweptDiscardCards: 9, superSteal: false } });

  it("shows the hero, the loot flow, and the score changes", () => {
    const html = renderToStaticMarkup(<BustPanel pub={bustPub()} viewerId="p1" now={null} />);
    expect(html).toContain("BUDI MELEDAK!");
    expect(html).toContain("14!");
    expect(html).toContain("-4 Poin");
    expect(html).toContain("+9 Kartu");
    expect(html).toContain("+13 Poin");
    expect(html).toContain("MULAI BABAK BARU");
    expect(html).not.toContain("RAMPAS 9</span>");
  });

  it("badges a Rampas 9 transfer", () => {
    const pub = bustPub();
    const html = renderToStaticMarkup(<BustPanel pub={{ ...pub, lastBust: { ...pub.lastBust!, superSteal: true } }} viewerId="p1" now={null} />);
    expect(html).toContain("nl-loot-badge");
  });
});
