import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Card, NineLivesPublicState } from "@/games/nine-lives/contract";
import { CARD_VARIANTS } from "@/games/nine-lives/deck";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { chipText, effectName, HandCard, microDesc, TableCard } from "@/games/nine-lives/ui/phone-parts";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const start = () => createNineLivesGame(players, { playerSeconds: 0 }, { now: 1_000 });
const cardOf = (effect: Card["effect"], value: number): Card => {
  const variant = CARD_VARIANTS.find((item) => item.effect === effect && item.value === value)!;
  return { ...variant, id: "card_01", variantNo: variant.no } as Card;
};
const withPublic = (patch: Partial<NineLivesPublicState>) => ({ ...start().public, ...patch });

describe("phone card parts", () => {
  it("names effects in Indonesian and keeps plain cards unlabeled", () => {
    expect(effectName(cardOf("REVERSE", 0))).toBe("PUTAR BALIK");
    expect(effectName(cardOf("SKIP", 1))).toBe("LEWATI");
    expect(effectName(cardOf("NONE", 5))).toBeNull();
    expect(microDesc(cardOf("NONE", 6))).toBe("Tambah 6 ke total");
    expect(chipText(cardOf("REVERSE", 2))).toBe("+2 · PUTAR BALIK");
    expect(chipText(cardOf("SET_TO_9", 0))).toBe("SET KE 9");
  });

  it("never shows the resulting total on a hand card", () => {
    const html = renderToStaticMarkup(<HandCard card={cardOf("NONE", 7)} selected={false} disabled={false} onTap={() => {}} ariaLabel="x" />);
    expect(html).not.toContain("Jadi");
    expect(html).not.toContain("MELEDAK");
    expect(html).toContain("Tambah 7 ke total");
  });
});

describe("TableCard", () => {
  it("shows the flow in play order and the empty-pot start line", () => {
    const html = renderToStaticMarkup(<TableCard pub={withPublic({})} viewerId="p1" />);
    expect(html).toContain("SEARAH JARUM JAM");
    expect(html).toContain("Belum ada kartu dibuang");
    expect(html).toContain("Sebelumnya");
    expect(html).toContain("Sisa Deck:");
  });

  it("swaps the side captions after a reverse", () => {
    const html = renderToStaticMarkup(<TableCard pub={withPublic({ direction: -1 })} viewerId="p1" />);
    expect(html).toContain("PUTAR BALIK");
    expect(html.indexOf("Berikutnya")).toBeLessThan(html.indexOf("Sebelumnya"));
  });

  it("shows who played the last card, the skipped player, and the Rampas alert", () => {
    const html = renderToStaticMarkup(<TableCard pub={withPublic({ topDiscardCard: cardOf("SKIP", 1), discardPileCount: 1, lastPlayedByPlayerId: "p1", lastEffect: { seq: 1, kind: "SKIP", byPlayerId: "p1", skippedPlayerId: "p2", direction: 1 }, activeSuperStealByPlayerId: "p1" })} viewerId="p1" />);
    expect(html).toContain("+1 · LEWATI");
    expect(html).toContain("Kamu");
    expect(html).toContain("Budi dilewati");
    expect(html).toContain("SIAGA RAMPAS");
  });
});
