import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { createGame } from "@/games/flip-7-vengeance/engine/engine";
import { cardLabel, lastActionText, TvBoard, tvGridColumns } from "@/games/flip-7-vengeance/ui/tv-board";

const players = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }];
const base = (): Flip7PublicState => createGame(players).public;

describe("tvGridColumns", () => {
  it("picks 2 columns for 2-4 players, 3 for 5-6, 4 for 7-12", () => {
    expect(tvGridColumns(2)).toBe(2);
    expect(tvGridColumns(4)).toBe(2);
    expect(tvGridColumns(5)).toBe(3);
    expect(tvGridColumns(6)).toBe(3);
    expect(tvGridColumns(7)).toBe(4);
    expect(tvGridColumns(8)).toBe(4);
    expect(tvGridColumns(12)).toBe(4);
  });
});

describe("lastActionText", () => {
  it("is null before anything has happened", () => {
    expect(lastActionText(base())).toBeNull();
  });

  it("covers every LastAction.kind", () => {
    const pub = base();
    const card = pub.players[0]!.numberCards[0] ?? { kind: "NUMBER" as const, id: "n1", value: 5, special: null };
    const cases: Array<[Flip7PublicState["lastAction"], RegExp]> = [
      [{ seq: 1, kind: "HIT", byPlayerId: "p1", targetPlayerId: null, secondTargetPlayerId: null, card }, /Ayu menarik kartu/],
      [{ seq: 1, kind: "STAY", byPlayerId: "p1", targetPlayerId: null, secondTargetPlayerId: null, card: null }, /Ayu STAY\./],
      [{ seq: 1, kind: "MODIFIER", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: null, card: { kind: "MODIFIER", id: "m1", effect: "-4" } }, /Budi kena -4/],
      [{ seq: 1, kind: "STEAL", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: null, card }, /Ayu mencuri kartu .* dari Budi/],
      [{ seq: 1, kind: "SWAP", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: "p3", card: null }, /Ayu menukar kartu antara Budi dan Citra/],
      [{ seq: 1, kind: "DISCARD", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: null, card }, /Ayu membuang kartu .* milik Budi/],
      [{ seq: 1, kind: "JUST_ONE_MORE", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: null, card }, /Just One More, Budi menarik satu kartu lagi/],
      [{ seq: 1, kind: "FLIP_FOUR", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: null, card: null }, /Flip Four, Budi menarik 4 kartu beruntun/],
      [{ seq: 1, kind: "FLIP7_BONUS", byPlayerId: "p1", targetPlayerId: "p2", secondTargetPlayerId: null, card: null }, /Ayu mencapai Flip 7 dan memberi -15 ke Budi/],
      [{ seq: 1, kind: "FLIP7_BONUS", byPlayerId: "p1", targetPlayerId: null, secondTargetPlayerId: null, card: null }, /Ayu mencapai Flip 7 dan mengambil \+15 untuk diri sendiri/],
      [{ seq: 1, kind: "NEW_ROUND", byPlayerId: "p1", targetPlayerId: null, secondTargetPlayerId: null, card: null }, /Ronde baru dimulai, giliran pertama Ayu/],
    ];
    for (const [lastAction, pattern] of cases) {
      expect(lastActionText({ ...pub, lastAction })).toMatch(pattern);
    }
  });

  it("appends a bust note on the same HIT that busted the player", () => {
    const pub = base();
    const busted: Flip7PublicState = { ...pub, players: pub.players.map((player, index) => (index === 0 ? { ...player, status: "BUST" } : player)) };
    const card = { kind: "NUMBER" as const, id: "n2", value: 5, special: null };
    const lastAction = { seq: 1, kind: "HIT" as const, byPlayerId: "p1", targetPlayerId: null, secondTargetPlayerId: null, card };
    expect(lastActionText({ ...busted, lastAction })).toMatch(/lalu BUST!/);
  });
});

describe("cardLabel", () => {
  it("labels number, modifier, and action cards", () => {
    expect(cardLabel({ kind: "NUMBER", id: "n1", value: 7, special: null })).toBe("7");
    expect(cardLabel({ kind: "MODIFIER", id: "m1", effect: "DIV_2" })).toBe("÷2");
    expect(cardLabel({ kind: "MODIFIER", id: "m2", effect: "-6" })).toBe("-6");
    expect(cardLabel({ kind: "ACTION", id: "a1", action: "STEAL" })).toBe("Steal");
    expect(cardLabel({ kind: "ACTION", id: "a2", action: "FLIP_FOUR" })).toBe("Flip Four");
    expect(cardLabel({ kind: "NUMBER", id: "n2", value: 13, special: "LUCKY_13" })).toBe("13 · Lucky");
  });
});

describe("TvBoard", () => {
  it("renders header meta and one tile per player", () => {
    const pub = base();
    const html = renderToStaticMarkup(<TvBoard pub={pub} />);
    expect(html).toContain(`Target ${pub.targetScore}`);
    expect(html).toContain("Sisa deck:");
    for (const player of players) expect(html).toContain(player.name);
    expect((html.match(/f7v-tv-player /g) ?? []).length).toBe(players.length);
    expect(html).toContain("Aktif");
  });

  it("carries the Indonesian status word for a BUST player, not just a colour class", () => {
    const pub: Flip7PublicState = { ...base(), players: base().players.map((player, index) => (index === 0 ? { ...player, status: "BUST" as const } : player)) };
    const html = renderToStaticMarkup(<TvBoard pub={pub} />);
    expect(html).toContain("is-bust");
    expect(html).toContain(">BUST</span>");
  });

  it("shows the BRUTAL MODE badge only when brutal mode is on", () => {
    const pub = { ...base(), brutalMode: true };
    expect(renderToStaticMarkup(<TvBoard pub={pub} />)).toContain("BRUTAL MODE");
    expect(renderToStaticMarkup(<TvBoard pub={base()} />)).not.toContain("BRUTAL MODE");
  });

  it("marks the current player's turn", () => {
    const pub = base();
    const html = renderToStaticMarkup(<TvBoard pub={pub} />);
    expect(html).toContain("GILIRAN");
    expect(html).toContain("is-turn");
  });

  const withHand = (status: "STAY" | "BUST"): Flip7PublicState => {
    const pub = base();
    const numberCards = [{ kind: "NUMBER" as const, id: "h1", value: 5, special: null }];
    const modifiers = [{ kind: "MODIFIER" as const, id: "h2", effect: "-4" as const }];
    return { ...pub, players: pub.players.map((player, index) => (index === 0 ? { ...player, status, numberCards, modifiers } : { ...player, numberCards: [] })) };
  };

  it("turns a BUST row face down with a stamp and keeps modifiers visible", () => {
    const html = renderToStaticMarkup(<TvBoard pub={withHand("BUST")} />);
    expect(html).toContain("Kartu tertutup");
    expect(html).not.toContain('aria-label="5"');
    expect(html).toContain('aria-label="-4"');
    expect(html).toContain(">BUST</span>");
  });

  it("keeps a STAY row face up with the sideways marker and badge", () => {
    const html = renderToStaticMarkup(<TvBoard pub={withHand("STAY")} />);
    expect(html).toContain("f7c-row is-stay");
    expect(html).toContain('aria-label="5"');
    expect(html).toContain(">STAY</span>");
    expect(html).not.toContain("Kartu tertutup");
  });

  it("reveals the pending card at hero size only while one is pending", () => {
    const pub: Flip7PublicState = { ...base(), pendingAction: { type: "STEAL", actorId: "p1", card: { kind: "ACTION", id: "a1", action: "STEAL" }, step: "PLAYER" } };
    expect(renderToStaticMarkup(<TvBoard pub={pub} />)).toContain("f7c-hero is-action is-steal");
    expect(renderToStaticMarkup(<TvBoard pub={base()} />)).not.toContain("f7v-tv-reveal");
  });
});
