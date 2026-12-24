import { describe, expect, it } from "vitest";
import type { Card, Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { createGame } from "@/games/flip-7-vengeance/engine/engine";
import { scoreline } from "@/games/flip-7-vengeance/rules";
import { choicesFor } from "@/games/flip-7-vengeance/ui/choices";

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
    expect(choicesFor(pub, "a").map((choice) => [choice.cardId, choice.risk])).toEqual([["b8", "RISIKO BUST untuk kamu"], ["b3", null]]);
  });

  it("offers every opponent for the Brutal Flip 7 penalty", () => {
    const pub = table({}, { phase: "PENDING_BRUTAL_FLIP7_CHOICE", pendingBrutalFlip7: { playerId: "b" } });
    expect(choicesFor(pub, "b").map((choice) => [choice.playerId, choice.label])).toEqual([["a", "-15 ke Ana"], ["c", "-15 ke Cici"]]);
  });
});

describe("scoreline", () => {
  const player = (patch: Partial<PlayerPublicState>): PlayerPublicState => ({ ...base.players[0]!, totalScore: 40, ...patch });

  it("adds the live round to the total and drops it on a BUST", () => {
    const hand = [num(5, "x"), num(8, "y")];
    expect(scoreline(player({ numberCards: hand }), "DRAWING", false)).toEqual({ total: 46, round: 6 });
    expect(scoreline(player({ numberCards: hand, status: "BUST" }), "DRAWING", false)).toEqual({ total: 40, round: 0 });
  });

  it("does not count the round twice once it is banked", () => {
    expect(scoreline(player({ roundScore: 13, totalScore: 53 }), "ROUND_OVER", false)).toEqual({ total: 53, round: 13 });
  });
});
