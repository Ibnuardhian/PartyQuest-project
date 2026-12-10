import { describe, expect, it } from "vitest";
import type { ModifierEffect, NumberCard } from "@/games/flip-7-vengeance/contract";
import { hasZeroLock, isFlip7, numberSum, roundScore, wouldBust } from "@/games/flip-7-vengeance/rules";

const num = (value: number, special: NumberCard["special"] = null): NumberCard => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special });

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
  it("halves the sum and floors it, with no modifiers", () => {
    expect(roundScore([num(5), num(6)], [])).toBe(5); // (5+6)/2 = 5.5 -> 5
  });

  it("subtracts flat modifiers after the round floor division", () => {
    expect(roundScore([num(5), num(6)], ["-2"])).toBe(3); // 5 - 2
  });

  it("floors the final score at 0, never going negative in Standard Mode", () => {
    expect(roundScore([num(1), num(2)], ["-10"])).toBe(0); // floor(3/2)=1, 1-10 -> floored to 0
  });

  it("applies DIV_2 as one more halving (floored) after the flat modifiers", () => {
    expect(roundScore([num(8), num(9)], ["DIV_2"])).toBe(4); // floor(17/2)=8, floor(8/2)=4
  });

  it("locks the round score to 0 while The Zero sits in the row, Flip 7 aside", () => {
    expect(roundScore([num(0, "ZERO"), num(12)], ["-2"])).toBe(0);
  });

  it("scores the Flip 7 bonus instead of the normal formula once 7 cards are collected", () => {
    const seven = [num(1), num(2), num(3), num(4), num(5), num(6), num(8)];
    expect(roundScore(seven, ["-2"])).toBe(15);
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
});
