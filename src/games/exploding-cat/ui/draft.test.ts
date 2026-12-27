import { describe, expect, it } from "vitest";
import type { Card, CardType } from "../cards";
import { dragMode, draftOf, fanCardWidth, fanLayout, FAN_ROW, gestureKey, groupCards, handLayout, isDoubleTap, moveItem, moveOf, onePerType, partnersOf, playSet, requestable, shownGroup, sortHand, WIDE_CARD, WIDE_HAND } from "./draft";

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
    expect(draftOf(cards("cat-taco", "cat-taco", "cat-feral"), null)).toMatchObject({ combo: "triple", needs: ["targetId", "named"] });
    expect(draftOf(cards("skip", "skip", "skip"), null)).toBeNull();
    const five = cards("cat-taco", "cat-melon", "cat-potato", "cat-beard", "cat-rainbow");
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
    expect(requestable({ profile: "good-vs-evil" })).toContain("gold-charm");
    expect(requestable({ profile: "good-vs-evil" })).not.toContain("bomb");
    expect(requestable({ profile: "good-vs-evil" })).not.toContain("burnt-charm");
  });
});

describe("hand helpers", () => {
  it("sorts equal cards together without touching the given hand", () => {
    const hand = cards("cat-taco", "skip", "cat-taco", "defuse");
    expect(sortHand(hand).map((card) => card.id)).toEqual(["c3", "c1", "c0", "c2"]);
    expect(hand[0]!.type).toBe("cat-taco");
  });

  it("puts the Zombie Kitten on the left, where the Defuse goes", () => {
    expect(sortHand(cards("skip", "cat-taco", "zombie", "nope")).map((card) => card.type)).toEqual(["zombie", "nope", "skip", "cat-taco"]);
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

describe("gestures", () => {
  const hand = cards("cat-taco", "cat-taco", "skip", "attack");

  it("adds the card to the picked ones only when they make a play", () => {
    expect(playSet(hand, ["c0"], "c1")).toEqual(["c0", "c1"]);
    expect(playSet(hand, ["c0", "c1"], "c1")).toEqual(["c0", "c1"]);
    expect(playSet(hand, ["c2"], "c3")).toEqual(["c3"]);
    expect(playSet(hand, [], "c2")).toEqual(["c2"]);
    expect(playSet(hand, ["gone"], "c2")).toEqual(["c2"]);
  });

  it("counts a quick second tap on the same card or spot", () => {
    const moment = "turn:a::";
    const last = { id: "a", at: 1000, x: 50, y: 50, moment, before: [] };
    expect(isDoubleTap(last, { id: "a", at: 1300, x: 60, y: 50, moment })).toBe(true);
    // Far along the same popped card is another pick, not a double tap.
    expect(isDoubleTap(last, { id: "a", at: 1300, x: 90, y: 50, moment })).toBe(false);
    expect(isDoubleTap(last, { id: "a", at: 1300, x: 0, y: 0, moment })).toBe(true);
    expect(isDoubleTap(last, { id: "b", at: 1300, x: 60, y: 50, moment })).toBe(true);
    expect(isDoubleTap(last, { id: "b", at: 1300, x: 90, y: 50, moment })).toBe(false);
    expect(isDoubleTap(last, { id: "a", at: 1500, x: 50, y: 50, moment })).toBe(false);
    expect(isDoubleTap(null, { id: "a", at: 1, x: 0, y: 0, moment })).toBe(false);
    expect(isDoubleTap(last, { id: "a", at: 1100, x: 50, y: 50, moment: "favor:b:1:0" })).toBe(false);
  });

  it("splits sideways reorder from upward play", () => {
    expect(dragMode(3, -3)).toBe("tap");
    expect(dragMode(60, -30)).toBe("move");
    expect(dragMode(0, -48)).toBe("play");
    expect(dragMode(80, -60)).toBe("play");
    // From a lower row, the lift has to clear the rows above first.
    expect(dragMode(0, -48, 60)).toBe("move");
    expect(dragMode(0, -120, 60)).toBe("play");
  });
});

describe("moveItem", () => {
  it("moves one item and keeps the rest in order", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });
});

describe("fanLayout", () => {
  it("fits 320px with 20 cards, focused or not, and clears the focused card", () => {
    const width = 296;
    for (let count = 1; count <= 24; count += 1) {
      const card = fanCardWidth(count);
      for (let focus = -1; focus < count; focus += 1) {
        const lefts = fanLayout(count, width, card, focus < 0 ? null : focus);
        expect(lefts).toHaveLength(count);
        lefts.forEach((left, index) => {
          expect(left).toBeGreaterThanOrEqual(-1e-6);
          expect(left + card).toBeLessThanOrEqual(width + 1e-6);
          if (index) expect(left).toBeGreaterThan(lefts[index - 1]!);
        });
        if (focus >= 0 && focus < count - 1 && count > 4) expect(lefts[focus + 1]! - lefts[focus]!).toBeCloseTo(card);
      }
    }
  });
});

describe("gestureKey", () => {
  const at = (phase: "turn" | "pending" | "favor", waitingOnId: string, pending: { id: number; nopes: number } | null) =>
    gestureKey({ waitingOnId, public: { phase, pending, discardPile: [] } } as unknown as Parameters<typeof gestureKey>[0]);

  it("changes with the top discard, which decides what a Clone does", () => {
    const over = (id: string) => gestureKey({ waitingOnId: "me", public: { phase: "turn", turnsOwed: 1, pending: null, discardPile: [{ id, type: "skip" }] } } as unknown as Parameters<typeof gestureKey>[0]);
    expect(over("a")).not.toBe(over("b"));
  });

  it("changes between two turns owed by the same player", () => {
    const owed = (turnsOwed: number) => gestureKey({ waitingOnId: "me", public: { phase: "turn", turnsOwed, pending: null, discardPile: [] } } as unknown as Parameters<typeof gestureKey>[0]);
    expect(owed(1)).not.toBe(owed(2));
  });

  it("changes when a Favor comes due under a Nope drag, so the card is not given away", () => {
    expect(at("favor", "me", { id: 1, nopes: 0 })).not.toBe(at("pending", "me", { id: 1, nopes: 0 }));
  });

  it("changes when someone else Nopes first, or another play starts", () => {
    const began = at("pending", "a", { id: 1, nopes: 0 });
    expect(at("pending", "a", { id: 1, nopes: 1 })).not.toBe(began);
    expect(at("pending", "a", { id: 2, nopes: 0 })).not.toBe(began);
    expect(at("pending", "a", { id: 1, nopes: 0 })).toBe(began);
  });
});

describe("handLayout", () => {
  it("splits more than 11 cards into two rows with strips wide enough to tap at 320px", () => {
    expect(handLayout(11, 280).rows).toBe(1);
    for (let count = 12; count <= 22; count += 1) {
      const { rows, slots, card } = handLayout(count, 280);
      expect(rows).toBe(2);
      expect(slots).toHaveLength(count);
      expect(slots.filter((slot) => slot.row === 0)).toHaveLength(Math.ceil(count / 2));
      expect(slots[1]!.left - slots[0]!.left).toBeGreaterThanOrEqual(20);
      for (const slot of slots) expect(slot.left + card).toBeLessThanOrEqual(280 + 1e-6);
    }
  });

  it("keeps every card 5:7 and the hand as tall as its cards", () => {
    expect(handLayout(2, 280)).toMatchObject({ card: 84, height: 118 });
    expect(handLayout(10, 280)).toMatchObject({ card: 72, height: 101 });
    expect(handLayout(14, 280)).toMatchObject({ card: 84, height: 118 + FAN_ROW });
  });

  it("uses larger cards in one row on a wide hand, two rows only when the strips would get too thin", () => {
    expect(handLayout(5, WIDE_HAND - 1).card).toBe(84);
    for (const [count, width] of [[5, WIDE_HAND], [20, 968], [30, 1140]] as const) {
      const { rows, card, height, slots } = handLayout(count, width);
      expect({ rows, card, height }).toEqual({ rows: 1, card: WIDE_CARD, height: 146 });
      expect(slots[1]!.left - slots[0]!.left).toBeGreaterThanOrEqual(30);
      for (const slot of slots) expect(slot.left + card).toBeLessThanOrEqual(width + 1e-6);
    }
    expect(handLayout(30, WIDE_HAND).rows).toBe(2);
    const [first, second] = handLayout(5, WIDE_HAND).slots;
    expect(second!.left - first!.left).toBe(WIDE_CARD + 8);
  });

});

describe("Zombie Kittens drafts", () => {
  const clone = [{ id: "c", type: "clone" as const }];

  it("plays a Clone as the card it lies on, and not at all when that cannot be copied", () => {
    expect(draftOf(clone, null, false, "favor")).toMatchObject({ type: "favor", needs: ["targetId"] });
    expect(draftOf(clone, null, false, "shuffle-now")).toMatchObject({ type: "shuffle-now" });
    expect(draftOf(clone, null, false, "shuffle-now")!.anytime).toBeUndefined();
    for (const under of [undefined, "nope", "clone", "barking", "cat-taco"] as const) expect(draftOf(clone, null, false, under)).toBeNull();
    expect(moveOf(draftOf(clone, null, false, "skip")!, clone, {})).toEqual({ type: "play", cardId: "c" });
  });

  it("marks the NOW cards, and asks Feed the Dead for its dead player", () => {
    expect(draftOf([{ id: "f", type: "feed-dead" }], null)).toMatchObject({ anytime: true, needs: ["targetId"] });
    expect(draftOf([{ id: "s", type: "shuffle-now" }], null)).toMatchObject({ anytime: true, needs: [] });
    expect(draftOf([{ id: "z", type: "zombie" }], null)).toBeNull();
  });

  it("lets a triple ask for the expansion's cards, not the Defuse left in the box", () => {
    expect(requestable({ profile: "party-pack", zombie: true })).toContain("zombie");
    expect(requestable({ profile: "party-pack", zombie: true })).not.toContain("defuse");
    expect(requestable({ profile: "party-pack" })).not.toContain("zombie");
  });
});
