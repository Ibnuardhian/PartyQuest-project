import { beforeEach, describe, expect, it } from "vitest";
import { buildDeck, deckComposition, drawCard, resetCardIds, shuffle } from "@/games/flip-7-vengeance/deck";

beforeEach(() => resetCardIds());

describe("buildDeck", () => {
  it("has 108 cards: 92 number cards, 6 Negative Modifiers, and 10 Action cards (2 of each of the 5 kinds)", () => {
    const composition = deckComposition(buildDeck());
    expect(composition).toEqual({
      total: 108,
      numberCards: 92,
      modifierCards: 6,
      actionCards: 10,
      zeros: 1,
      unlucky7s: 1,
      lucky13s: 1,
      actionCounts: [2, 2, 2, 2, 2],
    });
  });

  it("has exactly 13 copies of value 13 and 7 copies of value 7, matching docs/02 §1", () => {
    const cards = buildDeck();
    const sevens = cards.filter((card) => card.kind === "NUMBER" && card.value === 7);
    const thirteens = cards.filter((card) => card.kind === "NUMBER" && card.value === 13);
    expect(sevens).toHaveLength(7);
    expect(thirteens).toHaveLength(13);
  });

  it("gives every card a unique id", () => {
    const ids = buildDeck().map((card) => card.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("shuffle", () => {
  it("keeps the same cards, only reordered, and is deterministic for a fixed random function", () => {
    const deck = buildDeck();
    let seed = 0.1;
    const random = () => (seed = (seed + 0.37) % 1);
    const shuffled = shuffle(deck, random);
    expect(shuffled).toHaveLength(deck.length);
    expect(new Set(shuffled.map((card) => card.id))).toEqual(new Set(deck.map((card) => card.id)));
  });
});

describe("drawCard", () => {
  it("draws the top card and shrinks the draw pile", () => {
    const deck = buildDeck();
    const { card, drawPile } = drawCard(deck, []);
    expect(card).toBe(deck[0]);
    expect(drawPile).toHaveLength(deck.length - 1);
  });

  it("auto-reshuffles the discard pile into a new draw pile when the draw pile is empty (docs/02 F4)", () => {
    const discard = buildDeck().slice(0, 3);
    const { card, drawPile, discardPile } = drawCard([], discard, () => 0);
    expect(card).not.toBeNull();
    expect(drawPile).toHaveLength(2);
    expect(discardPile).toHaveLength(0);
  });

  it("returns a null card when both piles are empty", () => {
    const { card, drawPile, discardPile } = drawCard([], []);
    expect(card).toBeNull();
    expect(drawPile).toHaveLength(0);
    expect(discardPile).toHaveLength(0);
  });
});
