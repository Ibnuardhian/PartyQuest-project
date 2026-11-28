import { describe, expect, it } from "vitest";
import { abstainLast } from "@/games/werewolf/ui/vote-order";

describe("abstainLast", () => {
  it("moves the votes without a target to the end and keeps each group's order", () => {
    const votes = [{ id: 1, targetId: null }, { id: 2, targetId: "a" }, { id: 3, targetId: null }, { id: 4, targetId: "b" }];
    expect(abstainLast(votes).map((vote) => vote.id)).toEqual([2, 4, 1, 3]);
    expect(votes.map((vote) => vote.id)).toEqual([1, 2, 3, 4]);
  });
});
