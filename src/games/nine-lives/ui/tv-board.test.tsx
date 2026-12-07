import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NineLivesPublicState } from "@/games/nine-lives/contract";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { DirectionPill, TvBoard } from "@/games/nine-lives/ui/tv-board";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const base = (): NineLivesPublicState => createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 }).public;

describe("TvBoard", () => {
  it("lays out deck, total, pot, and one turn track", () => {
    const html = renderToStaticMarkup(<TvBoard pub={base()} now={null} />);
    expect(html).toContain("Tumpukan Tarik");
    expect(html).toContain("Kartu Tersisa");
    expect(html).toContain("TOTAL MEJA");
    expect(html).toContain("Pot Jarahan");
    expect(html).toContain("Belum ada kartu dimainkan");
    expect(html).toContain("GILIRAN AYU");
    expect(html.match(/class="nl-pcard[ "]/g)).toHaveLength(3);
    expect(html.match(/nl-tv-conn/g)).toHaveLength(2);
  });

  it("points the connectors back after a reverse and names the Rampas 9 owner", () => {
    const html = renderToStaticMarkup(<TvBoard pub={{ ...base(), direction: -1, activeSuperStealByPlayerId: "p3" }} now={null} />);
    expect(html).toContain("nl-tv-conn is-back");
    expect(html).toContain("SIAGA RAMPAS 9 · MILIK CITRA");
  });

  it("turns the circle red and explains the loot on a bust", () => {
    const pub: NineLivesPublicState = { ...base(), phase: "BUST_ANIMATION", bustPlayerId: "p2", lastBust: { bustPlayerId: "p2", bustTotal: 14, receiverPlayerId: "p3", victimPlayerId: "p2", stolenScoreCards: 4, sweptDiscardCards: 9, superSteal: false } };
    const html = renderToStaticMarkup(<TvBoard pub={pub} now={null} />);
    expect(html).toContain("is-bust");
    expect(html).toContain("14!");
    expect(html).toContain("Budi meledak!");
    expect(html).toContain("Citra merampas 4 poin Budi + 9 kartu Pot (Total +13 Poin)");
    expect(html).toContain("MELEDAK</i>");
  });

  it("names the direction in the header pill", () => {
    expect(renderToStaticMarkup(<DirectionPill direction={1} />)).toContain("SEARAH JARUM JAM");
    expect(renderToStaticMarkup(<DirectionPill direction={-1} />)).toContain("REVERSE AKTIF");
  });
});
