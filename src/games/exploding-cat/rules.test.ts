import { describe, expect, it } from "vitest";
import { CARD_TYPES, CARDS, copiesIn, PROFILE_IDS, type CardType } from "./cards";
import { createGame } from "./engine/engine";
import { allCards, seeded } from "./engine/testing";
import { deal, poolCounts, PROFILES, RuleError } from "./rules";

const sum = (counts: number[]) => counts.reduce((total, count) => total + count, 0);
/** The box editions; a recipe has its own table and tests (recipes.test.ts). */
const EDITIONS = PROFILE_IDS.filter((profile) => profile !== "recipes");
const TOTALS = { original: 56, "party-pack": 120, "good-vs-evil": 55 } as const;

describe("registry", () => {
  it("adds up to the box totals", () => {
    for (const profile of EDITIONS) expect(sum(CARD_TYPES.map((type) => copiesIn(profile, type)))).toBe(TOTALS[profile]);
  });

  it("matches the card list of docs/TASKS.md and the research, card by card", () => {
    // [original, party paw, party plain, good vs evil]
    const table: Record<CardType, [number, number, number, number]> = {
      bomb: [4, 0, 9, 4], defuse: [6, 3, 7, 6], nope: [5, 4, 5, 5], attack: [4, 2, 3, 2], "targeted-attack": [0, 2, 3, 2],
      skip: [4, 4, 6, 0], favor: [4, 2, 4, 4], shuffle: [4, 2, 4, 2], "see-3": [5, 3, 3, 0], "alter-3": [0, 2, 4, 0],
      "draw-bottom": [0, 3, 4, 0], "cat-taco": [4, 3, 4, 4], "cat-melon": [4, 3, 4, 4], "cat-potato": [4, 3, 4, 4],
      "cat-beard": [4, 3, 4, 4], "cat-rainbow": [4, 3, 4, 0], "cat-zombie": [0, 0, 0, 0], "cat-feral": [0, 2, 4, 4], armageddon: [0, 0, 0, 3],
      "raising-heck": [0, 0, 0, 2], "reveal-3": [0, 0, 0, 3], "gold-charm": [0, 0, 0, 1], "burnt-charm": [0, 0, 0, 1],
    // Imploding pack only: see IMPLODING_PACK.
    reverse: [0, 0, 0, 0], imploding: [0, 0, 0, 0],
      // Streaking pack only: see STREAKING_PACK.
      streaking: [0, 0, 0, 0], "super-skip": [0, 0, 0, 0], "see-5": [0, 0, 0, 0], "alter-5": [0, 0, 0, 0], "swap-ends": [0, 0, 0, 0],
      garbage: [0, 0, 0, 0], catomic: [0, 0, 0, 0], mark: [0, 0, 0, 0], curse: [0, 0, 0, 0],
      // Barking pack only: see BARKING_PACK.
      barking: [0, 0, 0, 0], "alter-now": [0, 0, 0, 0], bury: [0, 0, 0, 0], "personal-attack": [0, 0, 0, 0], "share-future": [0, 0, 0, 0],
      tower: [0, 0, 0, 0], "take-that": [0, 0, 0, 0], potluck: [0, 0, 0, 0],
      // Zombie pack only: see ZOMBIE_PACK.
      zombie: [0, 0, 0, 0], "attack-dead": [0, 0, 0, 0], "shuffle-now": [0, 0, 0, 0], "feed-dead": [0, 0, 0, 0], clone: [0, 0, 0, 0],
      "grave-robber": [0, 0, 0, 0], "dig-deeper": [0, 0, 0, 0], clairvoyance: [0, 0, 0, 0],
    };
    expect(Object.keys(table).sort()).toEqual([...CARD_TYPES].sort());
    for (const type of CARD_TYPES) {
      const [original, paw, plain, goodVsEvil] = table[type];
      expect({ type, counts: CARDS[type].counts }).toEqual({ type, counts: { original, partyPaw: paw, partyPlain: plain, goodVsEvil } });
      expect([type, ...EDITIONS.map((profile) => copiesIn(profile, type))]).toEqual([type, original, paw + plain, goodVsEvil]);
    }
  });

  it("keeps the reference names on action cards and its own on the rest", () => {
    expect(CARD_TYPES.map((type) => CARDS[type].name)).toEqual([
      "Exploding Cat", "Defuse", "Nope", "Attack (2x)", "Targeted Attack (2x)", "Skip", "Favor", "Shuffle", "See the Future (3x)",
      "Alter the Future (3x)", "Draw from the Bottom", "Tacocat", "Cattermelon", "Hairy Potato Cat",
      "Beard Cat", "Rainbow-Ralphing Cat", "Zombie Cat", "Feral Cat", "Armageddon", "Raising Heck", "Reveal the Future (3x)",
      "Godcat", "Devilcat", "Reverse", "Imploding Cat",
      "Streaking Cat", "Super Skip", "See the Future (5x)", "Alter the Future (5x)", "Swap Top and Bottom", "Garbage Collection", "Catomic Bomb", "Mark", "Curse of the Cat Butt",
      "Barking Kitten", "Alter the Future (3x) Now", "Bury", "Personal Attack (3x)", "Share the Future (3x)", "Tower of Power", "I'll Take That", "Potluck",
      "Zombie Kitten", "Attack of the Dead", "Shuffle Now", "Feed the Dead Now", "Clone", "Grave Robber", "Dig Deeper", "Clairvoyance Now",
    ]);
    expect(CARD_TYPES.filter((type) => /siram|nyiram|eits/i.test(CARDS[type].description))).toEqual([]);
  });

  it("lets Nope cancel everything but the bomb, the defuse, and the burnt charm", () => {
    expect(CARD_TYPES.filter((type) => !CARDS[type].cancellable)).toEqual(["bomb", "defuse", "burnt-charm", "imploding", "streaking", "barking", "zombie"]);
  });

  it("splits the party pack into pools of 44, 67, and 111 cards without bombs", () => {
    const size = (players: number) => sum(CARD_TYPES.filter((type) => type !== "bomb").map((type) => poolCounts("party-pack", players)[type]));
    expect([2, 3].map(size)).toEqual([44, 44]);
    expect([4, 7].map(size)).toEqual([67, 67]);
    expect([8, 10].map(size)).toEqual([111, 111]);
  });
});

describe("setup", () => {
  const SIZES = {
    original: { 2: 35, 3: 29, 4: 23, 5: 16 },
    "party-pack": { 2: 29, 3: 22, 4: 38, 5: 31, 6: 24, 7: 17, 8: 54, 9: 47, 10: 40 },
    "good-vs-evil": { 2: 32, 3: 26, 4: 20, 5: 13 },
  };

  for (const profile of EDITIONS) {
    for (const [players, size] of Object.entries(SIZES[profile])) {
      it(`${profile} with ${players} players`, () => {
        const count = Number(players);
        const { hands, drawPile, playmat } = deal(profile, count, seeded(count));
        const has = (type: CardType) => drawPile.filter((card) => card.type === type).length;
        expect(drawPile).toHaveLength(size);
        expect(has("bomb")).toBe(count - 1);
        for (const hand of hands) {
          expect(hand).toHaveLength(8);
          expect(hand.filter((card) => card.type === "defuse")).toHaveLength(1);
          expect(hand.some((card) => card.type === "bomb")).toBe(false);
        }
        expect(playmat.map((card) => card.type)).toEqual(profile === "good-vs-evil" ? ["gold-charm", "burnt-charm"] : []);

        const state = createGame(profile, Array.from({ length: count }, (_, index) => `p${index}`), seeded(count), 0);
        const cards = allCards(state);
        expect(cards).toHaveLength(TOTALS[profile]);
        expect(new Set(cards.map((card) => card.id)).size).toBe(TOTALS[profile]);
        expect(state.public.drawPileCount).toBe(size);
      });
    }
  }

  it("seats players in a random order", () => {
    const ids = ["a", "b", "c", "d", "e"];
    const orders = new Set([1, 2, 3, 4, 5].map((seed) => createGame("original", ids, seeded(seed), 0).public.players.map((player) => player.id).join()));
    expect(orders.size).toBeGreaterThan(1);
  });

  it("rejects bad player lists", () => {
    for (const profile of EDITIONS) {
      const { maxPlayers } = PROFILES[profile];
      expect(() => deal(profile, 1, seeded())).toThrow(RuleError);
      expect(() => deal(profile, maxPlayers + 1, seeded())).toThrow(RuleError);
    }
    expect(() => createGame("original", ["a", "a"], seeded(), 0)).toThrow(RuleError);
  });
});
