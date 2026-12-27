/**
 * "Recipes for Disaster": the whole contents of every recipe, from docs/research/recipes.md. A recipe fixes its deck,
 * its player range, and the deal; the packs' behaviour follows from the cards it holds. The research's CONFLICT
 * recipes and its old two-player columns are left out. A host may also build a deck from the box ("Buat sendiri");
 * it becomes a `Recipe` like the others, so everything that reads a recipe follows it.
 */

import type { CardType } from "./cards";

export const RECIPE_IDS = [
  "classic", "mind-games", "cat-fight", "black-hole", "eye-for-an-eye", "lightning-kittens", "meowsochist", "nope-sauce", "power-play", "sharing-is-caring", "sticky-fingers",
] as const;
export type RecipeId = (typeof RECIPE_IDS)[number];
export type RecipeChoice = RecipeId | "custom";

/** A host's own deck. Exploding Cats follow from the player count, so they are not listed. */
export interface CustomDeck {
  /** Cards dealt to each player, the guaranteed Defuse not counted. */
  hand: number;
  /** Whether each player is dealt one Defuse. */
  defuse: boolean;
  /** Defuses shuffled into the deck on top of those. */
  spareDefuses: number;
  /** How many of the Cats are Imploding Cats. */
  implodingCats: number;
  /** Every other card of the box by copies; absent means not in the deck. */
  cards: Partial<Record<CardType, number>>;
}

export interface Recipe {
  name: string;
  /** What sets it apart, for the lobby and the rules sheet. */
  note: string;
  minPlayers: number;
  maxPlayers: number;
  /** Cards dealt to each player, the guaranteed Defuse (if the recipe has any) not counted. */
  hand: number;
  /** A five-player table is dealt this many instead. */
  handAtFive?: number;
  /** False: no Defuse is dealt, whatever the deck holds. */
  dealsDefuse?: boolean;
  /** Copies of each card: one number, or one per player count from `minPlayers` up. "defuse" counts the dealt ones. */
  cards: Partial<Record<CardType, number | readonly number[]>>;
}

export const RECIPES: Record<RecipeId, Recipe> = {
  classic: {
    name: "Classic Mode", note: "Paling mirip Exploding Cat asli.", minPlayers: 2, maxPlayers: 5, hand: 7, handAtFive: 5,
    cards: { bomb: [1, 2, 3, 4], defuse: [3, 4, 5, 6], nope: [3, 5, 5, 5], attack: [2, 4, 4, 4], skip: [3, 4, 4, 4], shuffle: [2, 4, 4, 4], "see-3": [2, 5, 5, 5], "cat-taco": 4, "cat-rainbow": 4, "cat-beard": 4, "cat-zombie": [0, 4, 4, 4] },
  },
  "mind-games": {
    name: "Mind Games", note: "Banyak cara mengintip deck, sedikit cara mengubahnya.", minPlayers: 2, maxPlayers: 5, hand: 5,
    cards: { bomb: [1, 2, 3, 4], defuse: [2, 3, 4, 5], bury: 4, "see-3": 6, skip: 4, mark: 4, "draw-bottom": 2, reverse: 4, "cat-taco": 4, "cat-rainbow": 4, "cat-zombie": 4 },
  },
  "cat-fight": {
    name: "Cat Fight", note: "Deck kecil penuh serangan.", minPlayers: 2, maxPlayers: 4, hand: 2,
    cards: { bomb: [1, 2, 3], defuse: [2, 3, 4], attack: 4, "targeted-attack": 2, nope: 3, "alter-now": 2, reverse: 3 },
  },
  "black-hole": {
    name: "Black Hole", note: "Tanpa Defuse sama sekali; hanya Imploding Cat.", minPlayers: 3, maxPlayers: 5, hand: 7, handAtFive: 5,
    cards: { imploding: [2, 3, 4], skip: 5, nope: 4, shuffle: 5, "alter-3": 3, "swap-ends": 3, "draw-bottom": 3, "cat-taco": 3, "cat-rainbow": 3, "cat-feral": 4, "share-future": 4, reverse: 4 },
  },
  "eye-for-an-eye": {
    name: "Eye for an Eye", note: "Banyak kartu pengintip.", minPlayers: 3, maxPlayers: 5, hand: 7,
    cards: { bomb: [1, 2, 3], defuse: [4, 5, 6], imploding: 1, "see-3": 5, "alter-3": 3, "alter-now": 2, "share-future": 4, mark: 4, shuffle: 2, "cat-taco": 4, "cat-rainbow": 4, "cat-zombie": 4, attack: 4, skip: 4 },
  },
  "lightning-kittens": {
    name: "Lightning Kittens", note: "Tangan awal hanya 1 kartu + 1 Defuse.", minPlayers: 2, maxPlayers: 4, hand: 1,
    cards: { bomb: [1, 2, 3], defuse: [2, 3, 4], skip: 4, reverse: 2, nope: 2 },
  },
  meowsochist: {
    name: "Meowsochist", note: "Risiko tinggi, banyak Defuse.", minPlayers: 2, maxPlayers: 5, hand: 5,
    cards: { bomb: [2, 3, 4, 5], defuse: [5, 6, 7, 8], "personal-attack": 4, "take-that": 2, reverse: 3, "alter-now": 2, "share-future": 3, garbage: 2, "cat-taco": 4, "cat-rainbow": 4, "cat-feral": 6, streaking: 1 },
  },
  "nope-sauce": {
    name: "Nope Sauce", note: "Banyak Nope.", minPlayers: 2, maxPlayers: 5, hand: 7, handAtFive: 5,
    cards: { bomb: [1, 2, 3, 4], defuse: [2, 3, 4, 5], nope: 8, shuffle: 4, skip: 4, "alter-now": 2, "swap-ends": 2, attack: 3, "targeted-attack": 2, catomic: 1, bury: 3, "cat-taco": 4, "cat-feral": 6, reverse: 4 },
  },
  "power-play": {
    name: "Power Play", note: "Intip lima kartu, Super Skip, dan Streaking Cat.", minPlayers: 3, maxPlayers: 5, hand: 7,
    cards: { bomb: [2, 3, 4], defuse: [5, 6, 7], imploding: 1, streaking: 1, nope: 4, "see-5": 3, "share-future": 4, attack: 4, "draw-bottom": 2, skip: 4, "super-skip": 2, "cat-taco": 4, "cat-feral": 6, garbage: 2, bury: 2 },
  },
  "sharing-is-caring": {
    name: "Sharing is Caring", note: "Kartu dan intipan berpindah tangan, dengan Barking Kitten.", minPlayers: 3, maxPlayers: 5, hand: 5,
    cards: { bomb: [2, 3, 4], defuse: [4, 5, 6], mark: 4, "share-future": 4, skip: 4, "take-that": 4, "cat-taco": 4, "cat-rainbow": 4, "cat-feral": 4, barking: 2, "cat-zombie": 4 },
  },
  "sticky-fingers": {
    name: "Sticky Fingers", note: "Saling curi; hati-hati dengan Streaking Cat.", minPlayers: 2, maxPlayers: 5, hand: 7, handAtFive: 5,
    cards: { bomb: [2, 3, 4, 5], defuse: [3, 4, 5, 6], attack: 4, skip: 4, "take-that": 4, mark: 4, streaking: 1, "cat-taco": 4, "cat-rainbow": 4, "cat-zombie": 4, "cat-beard": 4, "cat-feral": 6 },
  },
};

export const recipeHand = ({ hand, handAtFive }: Recipe, players: number) => (players === 5 ? (handAtFive ?? hand) : hand);

export function recipeCopies({ cards, minPlayers }: Recipe, type: CardType, players: number): number {
  const count = cards[type] ?? 0;
  return typeof count === "number" ? count : (count[players - minPlayers] ?? 0);
}

export const recipeHas = (recipe: Recipe, type: CardType) => recipe.cards[type] !== undefined;

export const dealsDefuse = (recipe: Recipe) => recipe.dealsDefuse !== false && recipeHas(recipe, "defuse");

/** The box's 121 cards (the research's inventory table). */
export const RECIPE_BOX = {
  bomb: 6, defuse: 8, imploding: 4, barking: 2, streaking: 1, "see-3": 6, "see-5": 3, "alter-3": 3, "alter-now": 2,
  "share-future": 4, mark: 4, "cat-taco": 4, "cat-rainbow": 4, "cat-zombie": 4, "cat-beard": 4, "cat-feral": 6, shuffle: 5,
  attack: 6, "personal-attack": 4, "targeted-attack": 4, garbage: 2, "swap-ends": 3, "draw-bottom": 3, skip: 5,
  "super-skip": 2, reverse: 5, "take-that": 4, catomic: 1, bury: 4, nope: 8,
} as const satisfies Partial<Record<CardType, number>>;

/** The cards a host counts one by one; Cats and Defuses have settings of their own. */
export const CUSTOM_CARDS = (Object.keys(RECIPE_BOX) as Array<keyof typeof RECIPE_BOX>).filter((type) => type !== "bomb" && type !== "defuse" && type !== "imploding");
export const CUSTOM_MAX_HAND = 7;

const CUSTOM_SEATS = [2, 3, 4, 5];

/**
 * Players - 1 Cats, so somebody always wins. A Streaking Cat keeps one of them in a hand for good, so with it there
 * is one more, as in the box's own Streaking recipes; without that a two-player game could never end.
 */
export function customRecipe({ hand, defuse, spareDefuses, implodingCats, cards }: CustomDeck): Recipe {
  const imploding = CUSTOM_SEATS.map((players) => Math.min(implodingCats, players - 1));
  const all: Recipe["cards"] = {
    ...cards,
    bomb: CUSTOM_SEATS.map((players, index) => players - (cards.streaking ? 0 : 1) - imploding[index]!),
    imploding,
    defuse: CUSTOM_SEATS.map((players) => (defuse ? players : 0) + spareDefuses),
  };
  return {
    name: "Buat sendiri", note: "Dek pilihan host.", minPlayers: 2, maxPlayers: 5, hand, dealsDefuse: defuse,
    cards: Object.fromEntries(Object.entries(all).filter(([, count]) => [count].flat().some(Boolean))),
  };
}

/** The chosen recipe; `null` for a custom one whose deck is not filled in. */
export function recipeFor(id: RecipeChoice, custom?: CustomDeck): Recipe | null {
  if (id !== "custom") return RECIPES[id];
  return custom ? customRecipe(custom) : null;
}

/** A preset at this table size, as the starting point of a custom deck. */
export function customFrom(recipe: Recipe, playerCount: number): CustomDeck {
  const players = Math.min(recipe.maxPlayers, Math.max(recipe.minPlayers, playerCount));
  const copies = (type: CardType) => recipeCopies(recipe, type, players);
  return {
    hand: recipeHand(recipe, players),
    defuse: dealsDefuse(recipe),
    spareDefuses: Math.max(0, copies("defuse") - (dealsDefuse(recipe) ? players : 0)),
    implodingCats: copies("imploding"),
    cards: Object.fromEntries(CUSTOM_CARDS.flatMap((type) => (copies(type) ? [[type, copies(type)]] : []))),
  };
}

/** Cards in the whole deck, hands included, at this table size. */
export function deckSize(recipe: Recipe, players: number): number {
  return (Object.keys(recipe.cards) as CardType[]).reduce((sum, type) => sum + recipeCopies(recipe, type, players), 0);
}

/** Why this deck cannot be dealt to `players`, or `null`. */
export function customProblem(deck: CustomDeck, players: number): string | null {
  const dealt = deck.defuse ? players : 0;
  if (dealt + deck.spareDefuses > RECIPE_BOX.defuse) return `Defuse di kotak hanya ${RECIPE_BOX.defuse}: dengan ${players} pemain, cadangan paling banyak ${RECIPE_BOX.defuse - dealt}.`;
  // Hands come from everything but the Cats and the dealt Defuses.
  const have = Object.values(deck.cards).reduce((sum, count) => sum + count, deck.spareDefuses);
  const need = players * deck.hand;
  return need > have ? `Kartu tidak cukup: ${players} pemain x ${deck.hand} kartu perlu ${need} kartu, dek hanya punya ${have}. Tambah kartu atau kurangi tangan awal.` : null;
}
