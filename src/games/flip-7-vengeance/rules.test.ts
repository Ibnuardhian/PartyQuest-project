import { describe, expect, it } from "vitest";
import type { Card, ModifierEffect, NumberCard, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { canStay, hasZeroLock, isFlip7, liveRoundScore, numberSum, roundScore, validActionTargets, validModifierTargets, wouldBust } from "@/games/flip-7-vengeance/rules";

const num = (value: number, special: NumberCard["special"] = null): NumberCard => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special });
const modifierCard = (effect: ModifierEffect): Extract<Card, { kind: "MODIFIER" }> => ({ kind: "MODIFIER", id: `m-${Math.random()}`, effect });

const player = (id: string, status: PlayerPublicState["status"], numberCards: NumberCard[] = []): PlayerPublicState => ({
  id,
  name: id,
  status,
  numberCards,
  modifiers: [],
  roundScore: 0,
  totalScore: 0,
});

describe("numberSum / hasZeroLock / isFlip7", () => {
  it("sums card values, ignores The Zero's own value when locking, and counts 7 cards as Flip 7", () => {
    expect(numberSum([num(3), num(5)])).toBe(8);
    expect(hasZeroLock([num(0, "ZERO"), num(5)])).toBe(true);
    expect(hasZeroLock([num(5)])).toBe(false);
    expect(isFlip7([num(1), num(2), num(3), num(4), num(5), num(6), num(8)])).toBe(true);
    expect(isFlip7([num(1), num(2)])).toBe(false);
  });
});

describe("roundScore (Standard Mode, docs/02 §3)", () => {
  it("counts the number cards in full, with no modifiers", () => {
    expect(roundScore([num(12)], [], "ACTIVE", false)).toBe(12);
    expect(roundScore([num(5), num(6)], [], "ACTIVE", false)).toBe(11);
  });

  it("halves the sum, rounded down, only with the ÷2 modifier", () => {
    expect(roundScore([num(12)], ["DIV_2"], "ACTIVE", false)).toBe(6);
    expect(roundScore([num(8), num(9)], ["DIV_2"], "ACTIVE", false)).toBe(8); // floor(17/2)
  });

  it("halves before subtracting, whatever order the modifiers were attached", () => {
    expect(roundScore([num(8), num(9)], ["DIV_2", "-4"], "ACTIVE", false)).toBe(4);
    expect(roundScore([num(8), num(9)], ["-4", "DIV_2"], "ACTIVE", false)).toBe(4);
  });

  it("floors the final score at 0, never going negative in Standard Mode", () => {
    expect(roundScore([num(1), num(2)], ["-10"], "ACTIVE", false)).toBe(0);
  });

  it("locks the round score to 0 while The Zero sits in the row, Flip 7 aside", () => {
    expect(roundScore([num(0, "ZERO"), num(12)], ["-2"], "ACTIVE", false)).toBe(0);
  });

  it("adds the Flip 7 bonus on top of the normal formula once 7 cards are collected (docs/02 §3: a bonus, not a replacement)", () => {
    const seven = [num(1), num(2), num(3), num(4), num(5), num(6), num(8)];
    expect(roundScore(seven, ["-2"], "ACTIVE", false)).toBe(42); // 29 - 2 + 15
  });

  it("lets Flip 7 override The Zero's lock: the normal formula plus the bonus runs instead of locking to 0", () => {
    const sevenWithZero = [num(0, "ZERO"), num(1), num(2), num(3), num(4), num(5), num(6)];
    expect(roundScore(sevenWithZero, [], "ACTIVE", false)).toBe(36); // 21 + 15
  });

  it("always scores 0 for a BUSTed player, ignoring their leftover cards and modifiers", () => {
    expect(roundScore([num(5), num(6)], ["-2"], "BUST", false)).toBe(0);
  });
});

describe("roundScore (Brutal Mode, docs/02 §3)", () => {
  it("never floors at 0: a round score can go negative", () => {
    expect(roundScore([num(1), num(2)], ["-10"], "ACTIVE", true)).toBe(-7); // 3 - 10
  });

  it("still locks The Zero's base to 0, but keeps applying modifiers on top of it", () => {
    expect(roundScore([num(0, "ZERO")], ["-2"], "ACTIVE", true)).toBe(-2);
  });

  it("lets a BUSTed player's round score go negative from a Negative Modifier", () => {
    expect(roundScore([num(5), num(6)], ["-2"], "BUST", true)).toBe(-2);
  });
});

describe("liveRoundScore (docs/02 §3, the public-row estimate shown on a live screen before the round ends)", () => {
  it("matches roundScore for an in-progress ACTIVE hand", () => {
    const row = { ...player("p1", "ACTIVE", [num(5), num(6)]), modifiers: [modifierCard("-2")] };
    expect(liveRoundScore(row, false)).toBe(roundScore([num(5), num(6)], ["-2"], "ACTIVE", false));
    expect(liveRoundScore(row, false)).toBe(9); // 11 - 2
  });

  it("filters out anything that isn't a NUMBER/MODIFIER card before scoring, per its Card[] parameter types", () => {
    const actionCard: Extract<Card, { kind: "ACTION" }> = { kind: "ACTION", id: "a1", action: "DISCARD" };
    const withJunk = { ...player("p1", "ACTIVE", [num(5), num(6)]), numberCards: [num(5), num(6), actionCard], modifiers: [modifierCard("-2"), actionCard] };
    expect(liveRoundScore(withJunk, false)).toBe(roundScore([num(5), num(6)], ["-2"], "ACTIVE", false));
  });

  it("locks the live score to 0 while The Zero sits in the row, Flip 7 aside", () => {
    const row = player("p1", "ACTIVE", [num(0, "ZERO"), num(12)]);
    expect(liveRoundScore(row, false)).toBe(0);
  });

  it("scores Lucky 13's forgiven duplicate through the normal formula", () => {
    const row = player("p1", "ACTIVE", [num(13), num(13, "LUCKY_13")]);
    expect(liveRoundScore(row, false)).toBe(roundScore([num(13), num(13, "LUCKY_13")], [], "ACTIVE", false));
    expect(liveRoundScore(row, false)).toBe(26);
  });

  it("reads 0 for a BUST status regardless of leftover cards and modifiers, mirroring roundScore", () => {
    const row = { ...player("p1", "BUST", [num(5), num(6)]), modifiers: [modifierCard("-2")] };
    expect(liveRoundScore(row, false)).toBe(0);
  });
});

describe("canStay", () => {
  it("is false while The Zero sits in the row, true otherwise", () => {
    expect(canStay([num(0, "ZERO"), num(5)])).toBe(false);
    expect(canStay([num(5)])).toBe(true);
    expect(canStay([])).toBe(false);
  });
});

describe("validModifierTargets / validActionTargets (docs/02 §2.2, §3)", () => {
  const players = [player("p1", "ACTIVE", [num(5)]), player("p2", "STAY", [num(6)]), player("p3", "BUST")];

  it("Standard Mode excludes BUST players from Negative Modifier targets; Brutal Mode includes them", () => {
    expect(validModifierTargets(players, false)).toEqual(["p1", "p2"]);
    expect(validModifierTargets(players, true)).toEqual(["p1", "p2", "p3"]);
  });

  it("Action targets exclude BUST players regardless of mode, and STEAL additionally excludes the actor", () => {
    expect(validActionTargets(players, "DISCARD", "p1")).toEqual(["p1", "p2"]);
    expect(validActionTargets(players, "STEAL", "p1")).toEqual(["p2"]);
  });

  it("DISCARD also excludes a non-BUST player holding no card at all, so it never stalls on an empty pick", () => {
    const withEmptyHand = [player("p1", "ACTIVE", [num(5)]), player("p2", "ACTIVE")];
    expect(validActionTargets(withEmptyHand, "DISCARD", "p1")).toEqual(["p1"]);
  });

  it("STEAL and SWAP also exclude a non-BUST player with no number card to move, so neither stalls on an empty pick", () => {
    const mixedHands = [player("p1", "ACTIVE", [num(5)]), player("p2", "ACTIVE"), player("p3", "ACTIVE", [num(9)])];
    expect(validActionTargets(mixedHands, "STEAL", "p1")).toEqual(["p3"]); // excludes the actor (no card) and p2 (no card)
    expect(validActionTargets(mixedHands, "SWAP", "p1")).toEqual(["p1", "p3"]); // Swap allows self-targeting
  });
});

describe("Action targets count modifiers", () => {
  const rows = [player("p1", "ACTIVE"), { ...player("p2", "STAY"), modifiers: [{ kind: "MODIFIER" as const, id: "m", effect: "-4" as const }] }, player("p3", "ACTIVE", [num(9)])];

  it("lets STEAL, SWAP and DISCARD reach a player holding only a modifier", () => {
    expect(validActionTargets(rows, "STEAL", "p1")).toEqual(["p2", "p3"]);
    expect(validActionTargets(rows, "SWAP", "p1")).toEqual(["p2", "p3"]);
    expect(validActionTargets(rows, "DISCARD", "p1")).toEqual(["p2", "p3"]);
  });
});

describe("wouldBust (docs/02 §2.3, §1 Unlucky 7 / Lucky 13)", () => {
  it("busts on a duplicate number value", () => {
    expect(wouldBust([num(5)], num(5))).toBe(true);
    expect(wouldBust([num(5)], num(6))).toBe(false);
  });

  it("never busts on Unlucky 7, even with an existing 7", () => {
    expect(wouldBust([num(7)], num(7, "UNLUCKY_7"))).toBe(false);
  });

  it("allows a second copy of 13 (Lucky 13) but busts on a third", () => {
    expect(wouldBust([num(13)], num(13, "LUCKY_13"))).toBe(false);
    expect(wouldBust([num(13), num(13, "LUCKY_13")], num(13))).toBe(true);
  });

  it("busts on a second ordinary 13 when Lucky 13 isn't one of the two 13s involved", () => {
    expect(wouldBust([num(13)], num(13))).toBe(true);
  });
});
