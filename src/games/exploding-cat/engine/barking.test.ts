import { describe, expect, it } from "vitest";
import { BARKING_PACK, CARD_TYPES, copiesIn, type CardType } from "../cards";
import { comboOf, deal, RuleError, STASH_SIZE } from "../rules";
import { advance, buryCard, collectGarbage, defuse, drawCard, playCard, playCombo, playNope, reorderTop, type GameState } from "./engine";
import { allCards, cardId, rig, seeded } from "./testing";

const table = (hands: CardType[][], drawPile: CardType[]) => rig("party-pack", hands, drawPile, false, false, true);
/** Lets the Nope window close. */
const resolve = (state: GameState) => advance(state, state.public.deadline!, seeded(3));
const play = (state: GameState, playerId: string, type: CardType, targetId?: string) =>
  resolve(playCard(state, playerId, cardId(state, playerId, type), targetId ? { targetId } : {}, 0));
const types = (state: GameState, playerId: string) => state.secret.hands[playerId]!.map((card) => card.type).sort();
const player = (state: GameState, id: string) => state.public.players.find((other) => other.id === id)!;
/** Moves cards from the box under the crown. */
const stash = (state: GameState, ...wanted: CardType[]) => {
  state.secret.stash = wanted.map((type) => state.secret.removed.splice(state.secret.removed.findIndex((card) => card.type === type), 1)[0]!);
  return state;
};

describe("Barking setup", () => {
  it("adds 20 cards, sets 6 aside as the Stash without the Tower, and returns every spare Defuse", () => {
    expect(Object.values(BARKING_PACK).reduce((sum, count) => sum + count!, 0)).toBe(20);
    const dealt = deal("original", 3, seeded(5), false, false, true);
    const all = [...dealt.hands.flat(), ...dealt.drawPile, ...dealt.removed, ...dealt.stash];
    expect(all.length).toBe(CARD_TYPES.reduce((sum, type) => sum + copiesIn("original", type, false, false, true), 0));
    expect(dealt.stash).toHaveLength(STASH_SIZE);
    expect(dealt.stash.some((card) => ["tower", "bomb", "imploding"].includes(card.type))).toBe(false);
    expect(dealt.removed.filter((card) => card.type === "defuse")).toHaveLength(0);
    expect(() => deal("good-vs-evil", 3, seeded(), false, false, true)).toThrow(RuleError);
  });
});

describe("Barking Kitten", () => {
  it("puts the holder of the other one in danger at once, and the turn goes on", () => {
    let state = table([["barking", "skip"], ["barking", "defuse"]], ["skip", "favor"]);
    state = playCard(state, "p1", cardId(state, "p1", "barking"), {}, 0);
    expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: "p2", source: "barking" }, currentPlayerIndex: 0 });
    state = defuse(state, "p2", cardId(state, "p2", "defuse"), 1);
    expect(state.public).toMatchObject({ phase: "turn", danger: null, currentPlayerIndex: 0, turnsOwed: 1 });
    expect(state.public.discardPile.filter((card) => card.type === "barking")).toHaveLength(2);
  });

  it("waits face up while the other is in the pile, and then catches its owner", () => {
    let state = table([["barking"], ["skip"]], ["skip", "barking", "favor"]);
    state = playCard(state, "p1", cardId(state, "p1", "barking"), {}, 0);
    expect(player(state, "p1").barking?.type).toBe("barking");
    for (const id of ["p1", "p2", "p1"]) state = drawCard(state, id, 0);
    state = playCard(state, "p2", cardId(state, "p2", "barking"), {}, 0);
    // p1 holds no Defuse, so the game ends there.
    expect(state.public).toMatchObject({ phase: "game-over", winnerId: "p2" });
    expect(player(state, "p1").barking).toBeNull();
  });

  it("lets a player with both pick the victim, and is never a pair steal", () => {
    let state = table([["barking", "barking"], ["skip"], ["skip"]], ["skip"]);
    expect(comboOf(["barking", "barking"])).toBeNull();
    expect(() => playCombo(state, "p1", state.secret.hands.p1!.map((card) => card.id), { targetId: "p2" }, 0)).toThrow(RuleError);
    state = playCard(state, "p1", cardId(state, "p1", "barking"), { targetId: "p3" }, 0);
    expect(state.public.players.map((other) => other.alive)).toEqual([true, true, false]);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
  });
});

describe("Barking actions", () => {
  it("Personal Attack keeps the turn and owes three, on top of an attack", () => {
    const state = table([["personal-attack"], []], ["skip"]);
    expect(play(state, "p1", "personal-attack").public).toMatchObject({ currentPlayerIndex: 0, turnsOwed: 3, attacked: true });
    Object.assign(state.public, { attacked: true, turnsOwed: 2 });
    expect(play(state, "p1", "personal-attack").public.turnsOwed).toBe(5);
  });

  it("Bury moves the top card, a Cat too, without setting it off", () => {
    let state = play(table([["bury"], []], ["bomb", "skip", "favor"]), "p1", "bury");
    expect(state.public.phase).toBe("bury");
    state = buryCard(state, "p1", 2, 0);
    expect(state.secret.drawPile.map((card) => card.type)).toEqual(["skip", "favor", "bomb"]);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 1 });
  });

  it("Alter the Future Now plays out of turn and hands the turn back", () => {
    let state = table([["skip"], ["alter-now"]], ["skip", "favor", "shuffle"]);
    state = play(state, "p2", "alter-now");
    expect(state.public).toMatchObject({ phase: "alter", currentPlayerIndex: 0 });
    state = reorderTop(state, "p2", state.secret.peek!.cards.map((card) => card.id).reverse(), 1);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
    expect(state.secret.drawPile[0]!.type).toBe("shuffle");
  });

  it("Share the Future shows the order to the next player", () => {
    let state = play(table([["share-future"], []], ["skip", "favor", "shuffle"]), "p1", "share-future");
    state = reorderTop(state, "p1", state.secret.peek!.cards.map((card) => card.id), 0);
    expect(state.secret.peek).toMatchObject({ playerId: "p1", sharedWith: "p2" });
    // The next player still sees the rest after the sharer has drawn.
    state = drawCard(state, "p1", 0);
    expect(state.secret.peek!.cards.map((card) => card.type)).toEqual(state.secret.drawPile.map((card) => card.type));
  });

  it("Tower of Power makes every steal come from the Stash", () => {
    let state = stash(table([["tower", "skip"], ["favor", "cat-taco", "cat-taco"]], ["skip", "nope"]), "shuffle", "nope");
    state = play(state, "p1", "tower");
    expect(state.public.stash).toEqual({ ownerId: "p1", count: 2 });
    state = drawCard(state, "p1", 0);
    state = play(state, "p2", "favor", "p1");
    expect(state.public).toMatchObject({ phase: "turn", stash: { ownerId: "p1", count: 1 } });
    state = resolve(playCombo(state, "p2", state.secret.hands.p2!.filter((card) => card.type === "cat-taco").map((card) => card.id), { targetId: "p1" }, 0));
    expect(state.public.stash).toEqual({ ownerId: "p1", count: 0 });
    expect(types(state, "p1")).toContain("skip");
    expect(types(state, "p2")).toEqual(expect.arrayContaining(["shuffle", "nope"]));
  });

  it("a Stash dies with its wearer", () => {
    let state = stash(table([["skip"], []], ["bomb", "skip"]), "shuffle");
    state.public.stash = { ownerId: "p1", count: 1 };
    const before = allCards(state).length;
    state = drawCard(state, "p1", 0);
    expect(state.public.stash).toEqual({ ownerId: null, count: 0 });
    expect(allCards(state)).toHaveLength(before);
  });

  it("I'll Take That hands the next drawn card over, and blocks Bury", () => {
    let state = play(table([["take-that"], ["bury"]], ["skip", "favor", "shuffle"]), "p1", "take-that", "p2");
    expect(player(state, "p2").takeThat).toMatchObject({ by: "p1" });
    state = drawCard(state, "p1", 0);
    expect(() => playCard(state, "p2", cardId(state, "p2", "bury"), {}, 0)).toThrow(RuleError);
    state = drawCard(state, "p2", 0);
    expect(types(state, "p1")).toEqual(["favor", "skip"]);
    expect(types(state, "p2")).toEqual(["bury"]);
    expect(player(state, "p2").takeThat).toBeNull();
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
  });

  it("a Cat handed over is the taker's to defuse, and the drawer's turn is done", () => {
    let state = play(table([["take-that", "defuse"], [], []], ["skip", "bomb", "favor"]), "p1", "take-that", "p2");
    state = drawCard(state, "p1", 0);
    state = drawCard(state, "p2", 0);
    expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: "p1", handed: true }, currentPlayerIndex: 2 });
    state = defuse(state, "p1", cardId(state, "p1", "defuse"), 1);
    expect(state.public.phase).toBe("reinsert");
  });

  it("a card handed to a cursed player lands somewhere they cannot tell", () => {
    let state = play(table([["take-that", "skip", "nope", "favor"], []], ["shuffle", "defuse", "skip"]), "p1", "take-that", "p2");
    // Drawing ends a curse, so it lands after their own draw.
    state = drawCard(state, "p1", 0);
    state.public.players.find((other) => other.id === "p1")!.cursed = true;
    const rev = state.secret.rev?.p1 ?? 0;
    state = drawCard(state, "p2", 0);
    expect(types(state, "p1")).toContain("defuse");
    expect(state.secret.rev!.p1).toBeGreaterThan(rev);
  });

  it("an Imploding Cat stays with the one who drew it, and Bury keeps it face up", () => {
    const state = rig("party-pack", [["take-that", "bury"], []], ["imploding", "skip"], true, false, true);
    let next = play(state, "p1", "take-that", "p2");
    next.secret.drawPile[0]!.faceUp = false;
    next = play(next, "p1", "bury");
    next = buryCard(next, "p1", 0, 0);
    next = drawCard(next, "p2", 0);
    expect(next.public).toMatchObject({ phase: "reinsert", danger: { playerId: "p2" } });
  });

  it("Potluck stacks one card from everyone, the latest on top, and the turn goes on", () => {
    let state = play(table([["potluck", "skip"], ["favor"]], ["nope"]), "p1", "potluck");
    expect(state.public.phase).toBe("garbage");
    state = collectGarbage(state, "p2", cardId(state, "p2", "favor"), seeded(), 0);
    state = collectGarbage(state, "p1", cardId(state, "p1", "skip"), seeded(), 0);
    expect(state.secret.drawPile.map((card) => card.type)).toEqual(["favor", "skip", "nope"]);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
  });

  it("a Noped I'll Take That is just discarded", () => {
    let state = table([["take-that"], ["nope"]], ["skip"]);
    state = playCard(state, "p1", cardId(state, "p1", "take-that"), { targetId: "p2" }, 0);
    state = resolve(playNope(state, "p2", cardId(state, "p2", "nope"), 1));
    expect(player(state, "p2").takeThat).toBeFalsy();
  });
});
