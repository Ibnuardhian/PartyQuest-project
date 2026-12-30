import { describe, expect, it } from "vitest";
import type { Card, Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { createGame } from "@/games/flip-7-vengeance/engine/engine";
import { scoreline } from "@/games/flip-7-vengeance/rules";
import { brutalBonus, choicesFor, openRowOf, swapFirst, type Draft } from "@/games/flip-7-vengeance/ui/choices";

const num = (value: number, id: string): Card => ({ kind: "NUMBER", id, value, special: null });
const base = createGame([{ id: "a", name: "Ana" }, { id: "b", name: "Budi" }, { id: "c", name: "Cici" }]).public;

function table(rows: Record<string, Card[]>, extra: Partial<Flip7PublicState>): Flip7PublicState {
  return { ...base, players: base.players.map((player) => ({ ...player, numberCards: rows[player.id] ?? [] })), ...extra };
}

describe("choicesFor", () => {
  it("offers Steal targets to the actor only", () => {
    const pub = table({ a: [num(5, "a5")], b: [num(8, "b8")] }, { phase: "PENDING_TARGET_PLAYER", pendingAction: { type: "STEAL", actorId: "a", card: { kind: "ACTION", id: "s", action: "STEAL" }, step: "PLAYER" } });
    expect(choicesFor(pub, "a").map((choice) => choice.playerId)).toEqual(["b"]);
    expect(choicesFor(pub, "b")).toEqual([]);
  });

  it("warns before stealing a card that would bust the thief", () => {
    const pub = table({ a: [num(8, "a8")], b: [num(8, "b8"), num(3, "b3")] }, { phase: "PENDING_TARGET_CARD", pendingAction: { type: "STEAL", actorId: "a", card: { kind: "ACTION", id: "s", action: "STEAL" }, step: "CARD", firstPlayerId: "b" } });
    // The engine already holds the only player, so the row is open without a tap.
    expect(choicesFor(pub, "a").map((choice) => [choice.cardId, choice.risk])).toEqual([["b8", "RISIKO BUST untuk kamu"], ["b3", null]]);
    expect(choicesFor(pub, "a")[0]!.action).toEqual({ type: "pick-targets", picks: [{ targetPlayerId: "b", cardId: "b8" }] });
  });

  it("offers every opponent for the Brutal Flip 7 penalty", () => {
    const pub = table({}, { phase: "PENDING_BRUTAL_FLIP7_CHOICE", pendingBrutalFlip7: { playerId: "b" } });
    expect(choicesFor(pub, "b").map((choice) => [choice.playerId, choice.action])).toEqual([["a", undefined], ["c", undefined]]);
    // Tapping opens no row: it aims the one button, and the same tap again takes the aim back.
    const aimed = choicesFor(pub, "b", { playerId: "c", first: null });
    expect(openRowOf(aimed)).toBeNull();
    expect(aimed.map((choice) => choice.next?.playerId)).toEqual(["a", null]);
    expect(brutalBonus(pub, "b", { playerId: null, first: null })).toEqual({ label: "+15 untuk diri sendiri", action: { type: "choose-flip7-bonus", mode: "self" } });
    expect(brutalBonus(pub, "b", { playerId: "c", first: null })).toEqual({ label: "-15 ke Cici", action: { type: "choose-flip7-bonus", mode: "opponent", targetPlayerId: "c" } });
    expect(brutalBonus(pub, "a", { playerId: "c", first: null })).toBeNull();
  });
});

describe("choicesFor: selecting before committing", () => {
  const actionCard = (action: "STEAL" | "SWAP" | "FLIP_FOUR"): Card => ({ kind: "ACTION", id: "x", action });
  const rows = { a: [num(5, "a5"), num(3, "a3")], b: [num(8, "b8"), num(3, "b3")], c: [num(8, "c8")] };
  const pendingPick = (action: "STEAL" | "SWAP" | "FLIP_FOUR", patch: Partial<NonNullable<Flip7PublicState["pendingAction"]>> = {}) =>
    table(rows, { phase: "PENDING_TARGET_PLAYER", pendingAction: { type: action, actorId: "a", card: actionCard(action), step: "PLAYER", ...patch } });

  it("enlarges the tapped player's row and sends nothing until the next tap", () => {
    const pub = pendingPick("STEAL");
    const before = choicesFor(pub, "a");
    expect(before.every((choice) => choice.next && !choice.action)).toBe(true);
    expect(openRowOf(before)).toBeNull();
    const after = choicesFor(pub, "a", before[0]!.next);
    expect(openRowOf(after)).toBe("b");
    expect(after.filter((choice) => choice.cardId).map((choice) => choice.action)).toEqual([
      { type: "pick-targets", picks: [{ targetPlayerId: "b", cardId: "b8" }] },
      { type: "pick-targets", picks: [{ targetPlayerId: "b", cardId: "b3" }] },
    ]);
    // Another player is still one tap away.
    expect(openRowOf(choicesFor(pub, "a", after.find((choice) => choice.playerId === "c")!.next))).toBe("c");
  });

  it("offers one commit button where there is no card to pick", () => {
    const pub = pendingPick("FLIP_FOUR");
    const open = choicesFor(pub, "a", { playerId: "b", first: null }).filter((choice) => choice.action);
    expect(open).toEqual([expect.objectContaining({ label: "Pakai ke Budi", action: { type: "pick-targets", picks: [{ targetPlayerId: "b" }] } })]);
    expect(choicesFor(pub, "a", { playerId: "a", first: null }).find((choice) => choice.action)?.label).toBe("Pakai ke dirimu");
  });

  it("keeps a whole Swap changeable until the second card", () => {
    const pub = pendingPick("SWAP");
    const firstRow = choicesFor(pub, "a", { playerId: "b", first: null });
    const b8 = firstRow.find((choice) => choice.cardId === "b8")!;
    expect(b8.action).toBeUndefined();
    const picked = b8.next!;
    expect(swapFirst(pub, "a", picked)).toMatchObject({ playerId: "b", locked: false, card: { id: "b8" } });
    // A Swap is between two players, so the first card's row offers nothing more, tapped or not.
    const others = choicesFor(pub, "a", picked);
    expect(others.length).toBeGreaterThan(0);
    expect(others.map((choice) => choice.playerId)).not.toContain("b");

    const second = choicesFor(pub, "a", { ...picked, playerId: "a" });
    const a3 = second.find((choice) => choice.cardId === "a3")!;
    expect(a3.action).toEqual({ type: "pick-targets", picks: [{ targetPlayerId: "b", cardId: "b8" }, { targetPlayerId: "a", cardId: "a3" }] });
    // Budi gets the 3 he trades no 3 for: taking Ana's 3 doubles the one he keeps.
    expect(a3.risk).toBe("RISIKO BUST untuk Budi");
  });

  it("opens the other rows once Swap's card in the server-held row is selected", () => {
    const pub = pendingPick("SWAP", { step: "CARD", firstPlayerId: "b" });
    expect(choicesFor(pub, "a").map((choice) => choice.cardId)).toEqual(["b8", "b3"]);
    const picked: Draft = { playerId: "b", first: { targetPlayerId: "b", cardId: "b3" } };
    expect(choicesFor(pub, "a", picked).filter((choice) => !choice.cardId).map((choice) => choice.playerId)).toEqual(["a", "c"]);
    expect(choicesFor(pub, "a", { ...picked, playerId: "c" }).find((choice) => choice.cardId === "c8")!.action)
      .toEqual({ type: "pick-targets", picks: [{ targetPlayerId: "b", cardId: "b3" }, { targetPlayerId: "c", cardId: "c8" }] });
  });

  it("sends only the second half when the server already holds Swap's first card", () => {
    const pub = pendingPick("SWAP", { step: "SECOND_PLAYER", firstPlayerId: "b", firstCardId: "b8" });
    expect(swapFirst(pub, "a", { playerId: null, first: null })).toMatchObject({ playerId: "b", locked: true });
    expect(choicesFor(pub, "a").map((choice) => choice.playerId)).toEqual(["a", "c"]);
    expect(choicesFor(pub, "a", { playerId: "c", first: null }).find((choice) => choice.cardId)!.action)
      .toEqual({ type: "pick-targets", picks: [{ targetPlayerId: "c", cardId: "c8" }] });
  });
});

describe("choicesFor: modifiers", () => {
  const minus: Card = { kind: "MODIFIER", id: "m", effect: "-4" };
  const withModifier = (action: "STEAL" | "SWAP") => {
    const pub = table({ a: [num(5, "a5")], b: [], c: [num(5, "c5")] }, { phase: "PENDING_TARGET_PLAYER", pendingAction: { type: action, actorId: "a", card: { kind: "ACTION", id: "x", action }, step: "PLAYER" } });
    return { ...pub, players: pub.players.map((player) => (player.id === "b" ? { ...player, modifiers: [minus] } : player)) };
  };

  it("offers a modifier to Steal, with no bust warning", () => {
    const pub = withModifier("STEAL");
    const open = choicesFor(pub, "a", { playerId: "b", first: null }).find((choice) => choice.cardId);
    expect(open).toMatchObject({ cardId: "m", risk: null, action: { type: "pick-targets", picks: [{ targetPlayerId: "b", cardId: "m" }] } });
  });

  it("holds a modifier as Swap's first card and warns only for the number coming back", () => {
    const pub = withModifier("SWAP");
    const first = choicesFor(pub, "a", { playerId: "b", first: null }).find((choice) => choice.cardId === "m")!.next!;
    expect(swapFirst(pub, "a", first)).toMatchObject({ playerId: "b", card: { id: "m" } });
    expect(choicesFor(pub, "a", { ...first, playerId: "a" }).find((choice) => choice.cardId === "a5")!.risk).toBeNull();
    const five = { targetPlayerId: "a", cardId: "a5" };
    expect(choicesFor(pub, "a", { playerId: "c", first: five }).find((choice) => choice.cardId === "c5")!.risk).toBeNull();
    // Taking a second 5 while giving away only a modifier busts the receiver.
    const doubled = { ...pub, players: pub.players.map((player) => (player.id === "a" ? { ...player, modifiers: [{ ...minus, id: "am" }] } : player)) };
    const modifierFirst = { targetPlayerId: "a", cardId: "am" };
    expect(choicesFor(doubled, "a", { playerId: "c", first: modifierFirst }).find((choice) => choice.cardId === "c5")!.risk).toBe("RISIKO BUST untuk kamu");
  });
});

describe("scoreline", () => {
  const player = (patch: Partial<PlayerPublicState>): PlayerPublicState => ({ ...base.players[0]!, totalScore: 40, ...patch });

  it("adds the live round to the total and drops it on a BUST", () => {
    const hand = [num(5, "x"), num(8, "y")];
    expect(scoreline(player({ numberCards: hand }), "DRAWING", false)).toEqual({ total: 53, round: 13 });
    expect(scoreline(player({ numberCards: hand, status: "BUST" }), "DRAWING", false)).toEqual({ total: 40, round: 0 });
  });

  it("does not count the round twice once it is banked", () => {
    expect(scoreline(player({ roundScore: 13, totalScore: 53 }), "ROUND_OVER", false)).toEqual({ total: 53, round: 13 });
  });
});
