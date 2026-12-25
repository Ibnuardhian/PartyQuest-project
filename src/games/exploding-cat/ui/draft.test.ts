import { describe, expect, it } from "vitest";
import type { Card, CardType } from "../cards";
import { draftOf, moveOf, requestable } from "./draft";

const cards = (...types: CardType[]): Card[] => types.map((type, index) => ({ id: `c${index}`, type }));

describe("draftOf and moveOf", () => {
  it("plays a turn card with exactly the choices it takes", () => {
    const skip = cards("skip");
    expect(moveOf(draftOf(skip, null)!, skip, { targetId: "p2" })).toEqual({ type: "play", cardId: "c0" });
    const favor = cards("favor");
    expect(moveOf(draftOf(favor, null)!, favor, {})).toBeNull();
    expect(moveOf(draftOf(favor, null)!, favor, { targetId: "p2" })).toEqual({ type: "play", cardId: "c0", targetId: "p2" });
  });

  it("asks a combo for its target, card name, or discarded card", () => {
    expect(draftOf(cards("cat-taco", "cat-feral"), null)).toMatchObject({ combo: "pair", needs: ["targetId"] });
    expect(draftOf(cards("skip", "skip", "skip"), null)).toMatchObject({ combo: "triple", needs: ["targetId", "named"] });
    const five = cards("skip", "attack", "favor", "nope", "shuffle");
    expect(moveOf(draftOf(five, null)!, five, { discardId: "d", targetId: "p2" })).toEqual({ type: "combo", cardIds: ["c0", "c1", "c2", "c3", "c4"], discardId: "d" });
  });

  it("lets the gold charm imitate a card only after one is chosen", () => {
    const charm = cards("gold-charm");
    expect(draftOf(charm, null)).toMatchObject({ needsMimic: true, type: null });
    expect(moveOf(draftOf(charm, null)!, charm, {})).toBeNull();
    expect(moveOf(draftOf(charm, "skip")!, charm, {})).toEqual({ type: "play", cardId: "c0", as: "skip" });
  });

  it("is nothing for a selection that cannot be played", () => {
    expect(draftOf([], null)).toBeNull();
    expect(draftOf(cards("nope"), null)).toBeNull();
    expect(draftOf(cards("cat-taco"), null)).toBeNull();
    expect(draftOf(cards("skip", "attack"), null)).toBeNull();
  });

  it("never offers the bomb or the burnt charm to a triple", () => {
    expect(requestable("good-vs-evil")).toContain("gold-charm");
    expect(requestable("good-vs-evil")).not.toContain("bomb");
    expect(requestable("good-vs-evil")).not.toContain("burnt-charm");
  });
});
