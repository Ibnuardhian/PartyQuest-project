import { describe, expect, it } from "vitest";
import type { CardType } from "./cards";
import { advance, createGame, drawCard, playCard, playCombo, reinsertBomb, syncTable, type GameState } from "./engine/engine";
import { allCards, cardId, seeded } from "./engine/testing";
import { CARD_TYPES } from "./cards";
import { CUSTOM_CARDS, customFrom, customProblem, customRecipe, deckSize, RECIPE_BOX, RECIPE_IDS, recipeCopies, recipeHand, RECIPES, type CustomDeck, type RecipeId } from "./recipes";
import { drawRisk, inDeck, NOPELESS_WINDOW_MS, RuleError } from "./rules";
import { requestable } from "./ui/draft";
import { describeExplodingCatSettings } from "./ui/room-settings-editor";
import { createExplodingCatOnline } from "./server/online";
import { cardText, quickRules, ruleSections } from "./ui/rules-text";

/** The "Total deck" rows of docs/research/recipes.md, from each recipe's smallest table up. */
const TOTALS: Record<RecipeId, number[]> = {
  classic: [28, 44, 46, 48],
  "mind-games": [39, 41, 43, 45],
  "cat-fight": [17, 19, 21],
  "black-hole": [43, 44, 45],
  "eye-for-an-eye": [46, 48, 50],
  "lightning-kittens": [11, 13, 15],
  meowsochist: [38, 40, 42, 44],
  "nope-sauce": [46, 48, 50, 52],
  "power-play": [46, 48, 50],
  "sharing-is-caring": [40, 42, 44],
  "sticky-fingers": [44, 46, 48, 50],
};

const game = (recipe: RecipeId, players: number, seed = 1) =>
  createGame("recipes", Array.from({ length: players }, (_, index) => `p${index + 1}`), seeded(seed), 0, { recipe });
const count = (cards: readonly { type: CardType }[], type: CardType) => cards.filter((card) => card.type === type).length;
const sizes = (id: RecipeId) => TOTALS[id].map((total, index) => [RECIPES[id].minPlayers + index, total] as const);

describe("recipe setup", () => {
  it.each(RECIPE_IDS)("%s deals the research's deck at every table size", (id) => {
    const recipe = RECIPES[id];
    expect(TOTALS[id]).toHaveLength(recipe.maxPlayers - recipe.minPlayers + 1);
    for (const [players, total] of sizes(id)) {
      const state = game(id, players);
      const cards = allCards(state);
      expect(cards).toHaveLength(total);
      for (const type of Object.keys(recipe.cards) as CardType[]) expect(count(cards, type)).toBe(recipeCopies(recipe, type, players));
      const defuses = recipeCopies(recipe, "defuse", players);
      for (const hand of Object.values(state.secret.hands)) {
        expect(hand).toHaveLength(recipeHand(recipe, players) + (defuses > 0 ? 1 : 0));
        expect(count(hand, "defuse")).toBeGreaterThanOrEqual(defuses > 0 ? 1 : 0);
        expect(count(hand, "bomb") + count(hand, "imploding")).toBe(0);
      }
    }
  });

  it("deals five cards at five players where the sheet says so", () => {
    expect((["classic", "black-hole", "nope-sauce", "sticky-fingers", "eye-for-an-eye"] as const).map((id) => recipeHand(RECIPES[id], 5))).toEqual([5, 5, 5, 5, 7]);
  });

  it("refuses a table outside the recipe's range, and any pack", () => {
    expect(() => game("black-hole", 2)).toThrow(RuleError);
    expect(() => game("cat-fight", 5)).toThrow(RuleError);
    for (const pack of ["imploding", "streaking", "barking", "zombie"] as const) {
      expect(() => createGame("recipes", ["a", "b", "c"], seeded(), 0, { [pack]: true })).toThrow(RuleError);
    }
  });

  it("marks the packs a recipe's cards come from, and no Stash without Tower of Power", () => {
    const table = game("sharing-is-caring", 3).public;
    expect([table.imploding, table.streaking, table.barking, table.zombie, table.stash?.count]).toEqual([false, false, true, false, 0]);
    expect(game("power-play", 3).public).toMatchObject({ imploding: true, streaking: true, barking: false });
  });
});

describe("Black Hole", () => {
  /** p-first is on turn with face-up Imploding Cats at these positions and the rest as dealt. */
  function withCats(positions: number[]): GameState {
    const state = game("black-hole", 3);
    const cats = state.secret.drawPile.filter((card) => card.type === "imploding");
    const rest = state.secret.drawPile.filter((card) => card.type !== "imploding");
    positions.forEach((position, index) => rest.splice(position, 0, { ...cats[index]!, faceUp: true }));
    state.secret.drawPile = [...rest, ...cats.slice(positions.length)];
    syncTable(state);
    return state;
  }

  it("has two Cats for three players, face down, and no meter until one is on top", () => {
    const state = game("black-hole", 3);
    expect(count(state.secret.drawPile, "imploding")).toBe(2);
    expect(drawRisk(state.public)).toBe(0);
  });

  it("shows a face-up Cat on top as certain, one further down as no risk for the next draw", () => {
    expect(drawRisk(withCats([0, 4]).public)).toBe(100);
    const buried = withCats([3, 6]).public;
    expect([buried.implodingFaceUp, buried.implodingOnTop, drawRisk(buried)]).toEqual([true, false, 0]);
  });

  it("puts a second Cat back face up too, and takes its drawer out when it comes again", () => {
    let state = withCats([1]);
    const [first, second] = state.public.players.map((player) => player.id);
    const facedown = state.secret.drawPile.findIndex((card) => card.type === "imploding" && !card.faceUp);
    state.secret.drawPile.unshift(...state.secret.drawPile.splice(facedown, 1));
    syncTable(state);
    state = drawCard(state, first!, 1);
    expect(state.public.phase).toBe("reinsert");
    state = reinsertBomb(state, first!, 0, 2);
    expect(state.public.implodingOnTop).toBe(true);
    expect(count(state.secret.drawPile.filter((card) => card.faceUp), "imploding")).toBe(2);
    state = drawCard(state, second!, 3);
    expect(state.public.players.find((player) => player.id === second)).toMatchObject({ alive: false, bomb: { type: "imploding" } });
    expect(state.public).toMatchObject({ implodingFaceUp: true, implodingOnTop: false });
  });
});

describe("asking with a triple", () => {
  it("only names cards the recipe holds", () => {
    const state = game("black-hole", 3);
    const me = state.public.players[0]!.id;
    const target = state.public.players[1]!.id;
    state.secret.hands[me] = [1, 2, 3].map((n) => ({ id: `t${n}`, type: "cat-taco" as const }));
    syncTable(state);
    const ids = [cardId(state, me, "cat-taco"), "t2", "t3"];
    expect(() => playCombo(state, me, ids, { targetId: target, named: "defuse" }, 1)).toThrow(RuleError);
    expect(playCombo(state, me, ids, { targetId: target, named: "nope" }, 1).public.phase).toBe("pending");
  });
});

describe("a recipe with no Nope", () => {
  it("shows the victim an Attack before it lands", () => {
    const state = game("mind-games", 2);
    const at = state.public.currentPlayerIndex;
    const me = state.public.players[at]!.id;
    const victim = state.public.players[1 - at]!.id;
    state.secret.hands[me] = [{ id: "a1", type: "attack" }];
    syncTable(state);
    const server = createExplodingCatOnline(seeded());
    const session = { publicState: {}, secretState: { game: playCard(state, me, "a1", {}, 1), names: {}, bots: [], actorId: null, actorSince: 0 } };
    expect(server.view(session as never, { userId: victim, isHost: false })).toMatchObject({ public: { phase: "pending" } });
  });

  it("is closed by the server when the window ends, with no grace for a late Nope", () => {
    const state = game("mind-games", 2);
    const me = state.public.players[state.public.currentPlayerIndex]!.id;
    state.secret.hands[me] = [{ id: "s1", type: "skip" }];
    syncTable(state);
    const played = playCard(state, me, "s1", {}, 1);
    const server = createExplodingCatOnline(seeded());
    const session = { publicState: {}, secretState: { game: played, names: {}, bots: [], actorId: null, actorSince: 0 } };
    expect(server.advance(session as never, played.public.deadline! - 1)).toBeNull();
    expect(server.advance(session as never, played.public.deadline!)).not.toBeNull();
  });

  it("opens only a short window nobody can answer, and no rule or triple speaks of Nope holders", () => {
    const state = game("mind-games", 2);
    const me = state.public.players[state.public.currentPlayerIndex]!.id;
    state.secret.hands[me] = [{ id: "s1", type: "skip" }];
    syncTable(state);
    const played = playCard(state, me, "s1", {}, 1);
    expect(played.public).toMatchObject({ phase: "pending", deadline: 1 + NOPELESS_WINDOW_MS });
    expect(advance(played, NOPELESS_WINDOW_MS, seeded()).public.phase).toBe("pending");
    expect(advance(played, 1 + NOPELESS_WINDOW_MS, seeded()).public.phase).toBe("turn");
    expect(JSON.stringify(ruleSections(false, "mind-games"))).not.toContain("jendela Nope");
  });
});

describe("recipe settings", () => {
  const server = createExplodingCatOnline(seeded());
  const base = { profile: "recipes", nopeSeconds: 5, turnSeconds: 30 };

  it("defaults to Classic Mode, and keeps no recipe on other editions", () => {
    expect(server.parseSettings(base)).toMatchObject({ recipe: "classic" });
    expect(server.parseSettings({ ...base, recipe: "black-hole" })).toMatchObject({ recipe: "black-hole" });
    expect(server.parseSettings({ ...base, profile: "original", recipe: "black-hole" })).not.toHaveProperty("recipe");
  });

  it("refuses an unknown or unbuilt recipe and every pack", () => {
    expect(() => server.parseSettings({ ...base, recipe: "danger-mode" })).toThrow();
    for (const pack of ["imploding", "streaking", "barking", "zombie"]) expect(() => server.parseSettings({ ...base, [pack]: true })).toThrow();
  });

  it("starts only a table the recipe seats", () => {
    const members = ["a", "b"].map((userId) => ({ userId, displayName: userId }));
    expect(() => server.createRound(members, { ...base, recipe: "black-hole" })).toThrow(/3-5/);
  });
});

describe("recipe rules text", () => {
  it("lists only the recipe's cards and never promises a Defuse in Black Hole", () => {
    const sections = ruleSections(false, "black-hole");
    const cards = sections.find((section) => section.id === "kartu")!.items;
    expect(cards).toHaveLength(Object.keys(RECIPES["black-hole"].cards).length);
    expect(quickRules("black-hole").join(" ")).toContain("Tidak ada Defuse");
    expect(sections.map((section) => section.id)).toEqual(["giliran", "kombo", "resep", "kartu"]);
    expect(quickRules("classic")).toBe(quickRules());
  });
});

describe("rules text that matches the deck", () => {
  const combos = (recipe: RecipeId | "custom", custom?: CustomDeck) => ruleSections(false, recipe, custom).find((section) => section.id === "kombo")!.items.join(" ");
  const own = (cards: CustomDeck["cards"], extra: Partial<CustomDeck> = {}): CustomDeck => ({ hand: 5, defuse: true, spareDefuses: 0, implodingCats: 0, cards, ...extra });

  it("names Feral Cat and a combo only where the deck can make them", () => {
    expect(combos("classic")).toContain("Kombo 3 hanya memakai kartu kucing.");
    expect(combos("classic")).not.toMatch(/Feral|5 kartu/);
    expect(combos("custom", own({ "cat-taco": 1 }))).not.toMatch(/Kombo|3 kartu|5 kartu|Feral/);
    expect(combos("custom", own({ "cat-taco": 1, "cat-feral": 4 }))).toContain("Kombo 3 dan 5 hanya memakai kartu kucing; Feral Cat bisa jadi pengganti.");
  });

  it("does not promise a Defuse saves anyone at a table whose Cats are all Imploding", () => {
    for (const [implodingCats, players] of [[1, 2], [2, 3], [3, 4], [4, 5]] as const) {
      const custom = own({ skip: 20 }, { implodingCats });
      const text = quickRules("custom", custom, players).join(" ");
      expect(text).toContain("Defuse tidak bisa menjinakkan Imploding Cat");
      expect(text).not.toContain("Dengan Defuse, kamu selamat");
      expect(cardText("defuse", "custom", custom, players)).toBe("Tidak ada Exploding Cat di ronde ini, jadi Defuse tidak menjinakkan apa pun.");
      expect(ruleSections(false, "custom", custom, players).at(-1)!.items.join(" ")).not.toContain("Exploding Cat: ");
    }
    // One player more than the Imploding Cats leaves an Exploding Cat to defuse.
    const custom = own({ skip: 20 }, { implodingCats: 1 });
    expect(quickRules("custom", custom, 3)).toBe(quickRules());
    expect(cardText("defuse", "custom", custom, 3)).toContain("Jinakkan Exploding Cat");
  });

  it("says what a Defuse is still for when only Barking Kittens need it", () => {
    expect(cardText("defuse", "custom", own({ barking: 2 }, { implodingCats: 1 }), 2)).toContain("dari Barking Kitten");
  });

  it("names no pack in a recipe, and keeps the name where packs exist", () => {
    expect(cardText("imploding", "black-hole")).toBe("Tarikan pertama: selipkan lagi secara terbuka. Ditarik saat terbuka: gugur, tanpa Defuse atau Nope.");
    expect(cardText("imploding")).toContain("(paket Imploding)");
    for (const id of RECIPE_IDS) expect(ruleSections(false, id).at(-1)!.items.join(" ")).not.toContain("(paket");
  });
});

describe("the box", () => {
  it("holds 121 cards, and every preset is dealt from it", () => {
    expect(Object.values(RECIPE_BOX).reduce((sum, count) => sum + count, 0)).toBe(121);
    for (const id of RECIPE_IDS) {
      const recipe = RECIPES[id];
      for (const type of Object.keys(recipe.cards) as CardType[]) {
        for (let players = recipe.minPlayers; players <= recipe.maxPlayers; players += 1) expect(recipeCopies(recipe, type, players)).toBeLessThanOrEqual((RECIPE_BOX as Partial<Record<CardType, number>>)[type] ?? 0);
      }
    }
  });

  it("plays Zombie Cat as its own cat card, which no other edition has", () => {
    expect(RECIPES.classic.cards["cat-zombie"]).toBeDefined();
    expect(RECIPE_IDS.filter((id) => RECIPES[id].cards["cat-potato"] !== undefined)).toEqual([]);
    for (const profile of ["original", "party-pack", "good-vs-evil"] as const) expect(inDeck({ profile, imploding: true, streaking: true, barking: true, zombie: profile !== "good-vs-evil" }, "cat-zombie")).toBe(false);
  });
});

const deck = (over: Partial<CustomDeck> = {}): CustomDeck => ({ hand: 4, defuse: true, spareDefuses: 0, implodingCats: 0, cards: { skip: 5, attack: 6, nope: 8, "cat-zombie": 4 }, ...over });
const own = (custom: CustomDeck, players: number) => createGame("recipes", Array.from({ length: players }, (_, index) => `p${index + 1}`), seeded(), 0, { recipe: "custom", custom });

describe("a host's own deck", () => {
  it("starts from the chosen preset, card for card", () => {
    for (const id of RECIPE_IDS) {
      for (const [players] of sizes(id)) {
        const copy = customRecipe(customFrom(RECIPES[id], players));
        for (const type of CARD_TYPES) {
          // Eye for an Eye and Power Play mix an Imploding Cat in: the total stays players - 1 (players with Streaking).
          if (type !== "bomb" && type !== "imploding") expect([id, players, type, recipeCopies(copy, type, players)]).toEqual([id, players, type, recipeCopies(RECIPES[id], type, players)]);
        }
      }
    }
  });

  it.each([2, 3, 4, 5])("has one Cat less than its %i players, Imploding ones capped, and one more with Streaking", (players) => {
    const cats = (custom: CustomDeck) => {
      const cards = allCards(own(custom, players));
      return [count(cards, "bomb"), count(cards, "imploding")];
    };
    expect(cats(deck())).toEqual([players - 1, 0]);
    expect(cats(deck({ implodingCats: 4 }))).toEqual([0, players - 1]);
    expect(cats(deck({ implodingCats: 1 }))).toEqual([players - 2, 1]);
    expect(cats(deck({ implodingCats: 4, cards: { skip: 5, attack: 6, nope: 8, "cat-zombie": 4, streaking: 1 } }))).toEqual([1, players - 1]);
  });

  it("deals the chosen hand, with the Defuses as set", () => {
    const state = own(deck({ hand: 3, spareDefuses: 2 }), 3);
    for (const hand of Object.values(state.secret.hands)) expect(hand).toHaveLength(4);
    expect(count(allCards(state), "defuse")).toBe(5);
    expect(allCards(state)).toHaveLength(deckSize(customRecipe(deck({ hand: 3, spareDefuses: 2 })), 3));
    const bare = own(deck({ defuse: false }), 3);
    for (const hand of Object.values(bare.secret.hands)) expect(hand).toHaveLength(4);
    expect(count(allCards(bare), "defuse")).toBe(0);
  });

  it("marks packs, offers only its own cards, and opens no Nope window without a Nope", () => {
    const table = own(deck({ cards: { skip: 6, barking: 2, "cat-zombie": 4, "cat-feral": 4 } }), 2).public;
    expect([table.imploding, table.streaking, table.barking]).toEqual([false, false, true]);
    expect(requestable(table)).toEqual(["defuse", "skip", "cat-zombie", "cat-feral", "barking"].sort((a, b) => CARD_TYPES.indexOf(a as CardType) - CARD_TYPES.indexOf(b as CardType)));
    expect(inDeck(table, "nope")).toBe(false);
    expect(quickRules("custom", table.custom)).toBe(quickRules());
    const sections = ruleSections(false, "custom", table.custom);
    expect(sections.find((section) => section.id === "kartu")!.items).toHaveLength(6); // five titles and the Exploding Cat
    expect(sections.flatMap((section) => section.items).join(" ")).not.toMatch(/jendela Nope/);
    expect(quickRules("custom", deck({ defuse: false })).join(" ")).toContain("Tidak ada Defuse. Menarik Exploding Cat berarti gugur.");
  });

  it("says why a deck cannot be dealt", () => {
    expect(customProblem(deck(), 5)).toBeNull();
    expect(customProblem(deck({ spareDefuses: 4 }), 5)).toContain("Defuse di kotak hanya 8");
    expect(customProblem(deck({ hand: 7, cards: { skip: 5 } }), 3)).toBe("Kartu tidak cukup: 3 pemain x 7 kartu perlu 21 kartu, dek hanya punya 5. Tambah kartu atau kurangi tangan awal.");
    // Exactly enough is allowed: the draw pile is then the Cats alone.
    expect(customProblem(deck({ hand: 5, cards: { skip: 5, attack: 5 } }), 2)).toBeNull();
    expect(own(deck({ hand: 5, cards: { skip: 5, attack: 5 } }), 2).secret.drawPile).toHaveLength(1);
    expect(() => own(deck({ hand: 7, cards: {} }), 2)).toThrow(RuleError);
    expect(() => own(deck(), 6)).toThrow(RuleError);
  });

  describe("on the server", () => {
    const server = createExplodingCatOnline(seeded());
    const base = { profile: "recipes", recipe: "custom", nopeSeconds: 5, turnSeconds: 30 };
    const members = ["a", "b", "c"].map((userId) => ({ userId, displayName: userId }));

    it("keeps the deck without its zeros, and only for a custom recipe", () => {
      expect(server.parseSettings({ ...base, custom: deck({ cards: { skip: 2, nope: 0 } }) })).toMatchObject({ recipe: "custom", custom: deck({ cards: { skip: 2 } }) });
      expect(server.parseSettings({ ...base, recipe: "classic", custom: deck() })).not.toHaveProperty("custom");
      expect(server.parseSettings({ ...base, profile: "original", custom: deck() })).not.toHaveProperty("custom");
    });

    it.each([
      ["no deck", undefined],
      ["a card not in the box", { ...deck(), cards: { favor: 1 } }],
      ["a Cat counted by hand", { ...deck(), cards: { bomb: 1 } }],
      ["an unknown card", { ...deck(), cards: { "cat-dog": 1 } }],
      ["more than the box holds", { ...deck(), cards: { nope: 9 } }],
      ["a negative count", { ...deck(), cards: { nope: -1 } }],
      ["a fraction", { ...deck(), cards: { nope: 1.5 } }],
      ["a string count", { ...deck(), cards: { nope: "2" } }],
      ["one Barking Kitten", { ...deck(), cards: { barking: 1 } }],
      ["an extra key", { ...deck(), bombs: 3 }],
      ["a hand of 0", { ...deck(), hand: 0 }],
      ["a hand of 8", { ...deck(), hand: 8 }],
      ["9 spare Defuses", { ...deck(), spareDefuses: 9 }],
      ["5 Imploding Cats", { ...deck(), implodingCats: 5 }],
      ["a Defuse switch that is no boolean", { ...deck(), defuse: 1 }],
    ])("refuses %s", (_, custom) => {
      expect(() => server.parseSettings({ ...base, custom })).toThrow();
    });

    it("refuses to start a deck that cannot be dealt, saying why", () => {
      expect(() => server.createRound(members, server.parseSettings({ ...base, custom: deck({ hand: 7, cards: { skip: 1 } }) }))).toThrow(/Kartu tidak cukup/);
      expect(() => server.createRound(members, server.parseSettings({ ...base, custom: deck() }))).not.toThrow();
    });

    it("lists the deck for players who cannot edit it", () => {
      const rows = describeExplodingCatSettings(server.parseSettings({ ...base, custom: deck({ cards: { skip: 2, nope: 3 } }) }));
      expect(rows).toContainEqual({ label: "Kartu lain (5)", value: "Skip x2, Nope x3" });
    });
  });

  it("offers every box card but the Cats and Defuse", () => {
    expect(CUSTOM_CARDS).toHaveLength(Object.keys(RECIPE_BOX).length - 3);
  });
});
