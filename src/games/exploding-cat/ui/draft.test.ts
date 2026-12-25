import { describe, expect, it } from "vitest";
import type { Card, CardType } from "../cards";
import { draftOf, groupCards, moveOf, onePerType, partnersOf, requestable, shownGroup, sortHand } from "./draft";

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

describe("hand helpers", () => {
  it("sorts equal cards together without touching the given hand", () => {
    const hand = cards("cat-taco", "skip", "cat-taco", "defuse");
    expect(sortHand(hand).map((card) => card.id)).toEqual(["c3", "c1", "c0", "c2"]);
    expect(hand[0]!.type).toBe("cat-taco");
  });

  it("raises only what can join a picked cat card", () => {
    const hand = cards("cat-taco", "cat-taco", "cat-feral", "gold-charm", "cat-melon", "skip");
    expect([...partnersOf([hand[0]!], hand)]).toEqual(["c1", "c2", "c3"]);
    expect([...partnersOf([hand[0]!, hand[1]!], hand)]).toEqual(["c2", "c3"]);
    expect(partnersOf([hand[0]!, hand[1]!, hand[2]!], hand).size).toBe(0);
    expect(partnersOf([hand[2]!], hand).size).toBe(0);
    expect(partnersOf([hand[5]!], hand).size).toBe(0);
  });
});

describe("discard choices", () => {
  it("offers one card per title, under its kind", () => {
    const pile = cards("draw-bottom", "draw-bottom", "cat-taco", "draw-bottom", "defuse");
    const offered = onePerType(pile);
    expect(offered.map((card) => card.id)).toEqual(["c3", "c2", "c4"]);
    expect(groupCards(offered).map(([name, list]) => [name, list.map((card) => card.type)])).toEqual([
      ["Penyelamat", ["defuse"]],
      ["Intip dan atur deck", ["draw-bottom"]],
      ["Kucing", ["cat-taco"]],
    ]);
  });
});

describe("shownGroup", () => {
  it("falls back to the first group when the remembered one is gone, and stays closed when closed", () => {
    expect(shownGroup(["Aksi", "Kucing"], "Kucing")).toBe("Kucing");
    expect(shownGroup(["Aksi"], "Kucing")).toBe("Aksi");
    expect(shownGroup(["Aksi"], null)).toBeNull();
  });
});
