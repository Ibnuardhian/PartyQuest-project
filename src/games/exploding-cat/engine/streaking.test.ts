import { describe, expect, it } from "vitest";
import { copiesIn, CARD_TYPES, type CardType } from "../cards";
import { bombsInPile, deal, drawRisk, explodingInGame, RuleError } from "../rules";
import {
  advance, blindId as faceDown, collectGarbage, createGame, defuse, drawCard, giveCard, giveUp, pickCard, playCard, playCombo, playNope, reinsertBomb, type GameState,
} from "./engine";
import { allCards, cardId, rig, seeded } from "./testing";

const table = (hands: CardType[][], drawPile: CardType[]) => rig("party-pack", hands, drawPile, false, true);
/** Lets the Nope window close. */
const resolve = (state: GameState) => advance(state, state.public.deadline!, seeded(3));
const play = (state: GameState, playerId: string, type: CardType, targetId?: string) =>
  resolve(playCard(state, playerId, cardId(state, playerId, type), targetId ? { targetId } : {}, 0));
const types = (state: GameState, playerId: string) => state.secret.hands[playerId]!.map((card) => card.type).sort();
/** The face-down id a cursed player would use for this card. */
const blindId = (state: GameState, playerId: string, type: CardType) => faceDown(state, playerId, state.secret.hands[playerId]!.findIndex((card) => card.type === type));
const curse = (state: GameState, playerId: string) => {
  state.public.players.find((player) => player.id === playerId)!.cursed = true;
  return state;
};

describe("Streaking setup", () => {
  it("adds 15 cards, one Cat per seat, one Defuse each and two spare in the pile", () => {
    for (const [profile, imploding, players] of [["original", false, 5], ["party-pack", false, 10], ["party-pack", true, 2], ["original", true, 6]] as const) {
      const dealt = deal(profile, players, seeded(players), imploding, true);
      const all = [...dealt.hands.flat(), ...dealt.drawPile, ...dealt.removed, ...dealt.playmat];
      expect(all.length).toBe(CARD_TYPES.reduce((sum, type) => sum + copiesIn(profile, type, imploding, true), 0));
      expect(dealt.drawPile.filter((card) => card.type === "bomb" || card.type === "imploding").length).toBe(players);
      expect(explodingInGame(players, imploding, true)).toBe(players - (imploding ? 1 : 0));
      expect(dealt.hands.every((hand) => hand.length === 8 && hand.filter((card) => card.type === "defuse").length >= 1)).toBe(true);
      expect(dealt.drawPile.filter((card) => card.type === "defuse").length).toBeLessThanOrEqual(2);
    }
    expect(() => deal("good-vs-evil", 3, seeded(), false, true)).toThrow(RuleError);
  });
});

describe("Streaking Cat", () => {
  it("keeps a drawn Cat secretly: the log and the public table show an ordinary draw", () => {
    const state = table([["streaking"], ["skip"]], ["bomb", "skip"]);
    const next = drawCard(state, "p1", 0);
    expect(types(next, "p1")).toEqual(["bomb", "streaking"]);
    expect(next.public.danger).toBeNull();
    expect(next.public.log.at(-1)).toMatchObject({ kind: "draw", playerId: "p1" });
    expect(JSON.stringify(next.public)).not.toContain(`"${cardId(next, "p1", "bomb")}"`);
    // The public count cannot tell the held Cat from one still in the pile.
    expect(bombsInPile(next.public)).toBe(2);
    expect(bombsInPile(next.public, 1)).toBe(1);
  });

  it("holds only one: a second Cat has to be defused", () => {
    const next = drawCard(table([["streaking", "bomb", "defuse"], []], ["bomb", "skip"]), "p1", 0);
    expect(next.public.phase).toBe("defuse");
  });

  it("blows up when the Streaking Cat is stolen, without ending anybody's turn", () => {
    let state = table([["cat-taco", "cat-taco"], ["streaking", "bomb", "defuse"]], ["skip", "favor"]);
    state = resolve(playCombo(state, "p1", state.secret.hands.p1!.map((card) => card.id), { targetId: "p2" }, 0));
    state = pickCard(state, "p1", state.secret.hands.p2!.findIndex((card) => card.type === "streaking"), 1);
    expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: "p2", fromHand: true }, currentPlayerIndex: 0 });
    state = defuse(state, "p2", cardId(state, "p2", "defuse"), 2);
    state = reinsertBomb(state, "p2", 1, 3);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0, turnsOwed: 1, danger: null });
    expect(state.secret.drawPile[1]!.type).toBe("bomb");
  });

  it("blows up the player who receives the Cat", () => {
    let state = table([["favor", "skip"], ["streaking", "bomb"]], ["skip", "favor"]);
    state = play(state, "p1", "favor", "p2");
    state = giveCard(state, "p2", cardId(state, "p2", "bomb"), 1, seeded());
    // p1 has no Defuse: out at once, and the game is over.
    expect(state.public).toMatchObject({ phase: "game-over", winnerId: "p2" });
  });

  it("is eliminated with no Defuse, taking one Cat out of the game", () => {
    let state = table([["cat-taco", "cat-taco"], ["streaking", "bomb"], ["skip"]], ["skip", "favor"]);
    state = resolve(playCombo(state, "p1", state.secret.hands.p1!.map((card) => card.id), { targetId: "p2" }, 0));
    state = pickCard(state, "p1", state.secret.hands.p2!.findIndex((card) => card.type === "streaking"), 1);
    expect(state.public.players[1]).toMatchObject({ alive: false, bomb: { type: "bomb" } });
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
  });
});

describe("new actions", () => {
  it("Super Skip ends every owed turn", () => {
    const state = table([["super-skip"], []], ["skip"]);
    state.public.turnsOwed = 6;
    state.public.attacked = true;
    expect(play(state, "p1", "super-skip").public).toMatchObject({ currentPlayerIndex: 1, turnsOwed: 1, attacked: false });
  });

  it("sees and reorders five cards", () => {
    const pile: CardType[] = ["skip", "favor", "shuffle", "nope", "attack", "bomb"];
    expect(play(table([["see-5"], []], pile), "p1", "see-5").secret.peek!.cards.map((card) => card.type)).toEqual(pile.slice(0, 5));
    expect(play(table([["alter-5"], []], pile), "p1", "alter-5").public.phase).toBe("alter");
  });

  it("Swap Top and Bottom swaps the two ends", () => {
    const next = play(table([["swap-ends"], []], ["skip", "favor", "bomb"]), "p1", "swap-ends");
    expect(next.secret.drawPile.map((card) => card.type)).toEqual(["bomb", "favor", "skip"]);
  });

  it("Catomic Bomb puts every Cat on top, leaves the Imploding Cat, and ends one turn", () => {
    const state = rig("party-pack", [["catomic"], [], []], ["skip", "bomb", "imploding", "favor", "bomb"], true, true);
    const next = play(state, "p1", "catomic");
    expect(next.secret.drawPile.slice(0, 2).map((card) => card.type)).toEqual(["bomb", "bomb"]);
    expect(next.secret.drawPile.length).toBe(5);
    expect(next.public).toMatchObject({ currentPlayerIndex: 1, phase: "turn" });
    expect(next.public.log.findLast((event) => event.kind === "catomic")!.count).toBe(2);
    expect(drawRisk(next.public)).toBe(100);
  });

  it("Mark turns one random card up until it leaves the hand", () => {
    let state = play(table([["mark", "cat-taco", "cat-taco"], ["skip"]], ["favor", "nope"]), "p1", "mark", "p2");
    expect(state.secret.hands.p2![0]!.marked).toBe(true);
    state = resolve(playCombo(state, "p1", state.secret.hands.p1!.map((card) => card.id), { targetId: "p2" }, 1));
    state = pickCard(state, "p1", 0, state.public.deadline! - 1);
    expect(state.secret.hands.p1![0]).toEqual({ id: state.secret.hands.p1![0]!.id, type: "skip" });
  });

  it("Garbage Collection takes one card from everyone who has any, at once", () => {
    let state = table([["garbage", "skip"], ["favor", "nope"], []], ["see-3"]);
    state = play(state, "p1", "garbage");
    expect(state.public.garbage!.waiting.sort()).toEqual(["p1", "p2"]);
    const deadline = state.public.deadline;
    state = collectGarbage(state, "p2", cardId(state, "p2", "favor"), seeded(), deadline! - 5000);
    expect(state.public.deadline).toBe(deadline);
    expect(state.secret.hands.p2!.length).toBe(2);
    state = collectGarbage(state, "p1", cardId(state, "p1", "skip"), seeded(), deadline! - 1000);
    expect(state.public).toMatchObject({ phase: "turn", drawPileCount: 3, garbage: null, currentPlayerIndex: 0 });
    expect(types(state, "p2")).toEqual(["nope"]);
  });

  it("Garbage Collection picks at random on timeout; a held Cat may be given back", () => {
    let state = play(table([["garbage", "streaking", "bomb"], ["favor"]], ["see-3"]), "p1", "garbage");
    state = collectGarbage(state, "p1", cardId(state, "p1", "bomb"), seeded(), 0);
    state = advance(state, state.public.deadline!, seeded());
    expect(state.public).toMatchObject({ phase: "turn", drawPileCount: 3, danger: null });
    expect(types(state, "p1")).toEqual(["streaking"]);
  });

  it("Garbage Collection of the Streaking Cat sets the held Cat off", () => {
    let state = play(table([["garbage", "streaking", "bomb", "defuse"], []], ["see-3"]), "p1", "garbage");
    state = collectGarbage(state, "p1", cardId(state, "p1", "streaking"), seeded(), 0);
    expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: "p1", fromHand: true } });
  });

  it("a Nope cancels them like any action", () => {
    let state = table([["curse"], ["nope"]], ["see-3"]);
    state = playCard(state, "p1", cardId(state, "p1", "curse"), { targetId: "p2" }, 0);
    state = resolve(playNope(state, "p2", cardId(state, "p2", "nope"), 1));
    expect(state.public.players[1]!.cursed).toBeFalsy();
  });
});

describe("Curse of the Cat Butt", () => {
  it("curses until a successful draw, and takes only face-down ids meanwhile", () => {
    let state = play(table([["curse"], ["skip", "defuse"]], ["favor", "nope"]), "p1", "curse", "p2");
    state = drawCard(state, "p1", state.public.deadline! - 1);
    const skip = cardId(state, "p2", "skip");
    expect(() => playCard(state, "p2", skip, {}, state.public.deadline! - 1)).toThrow(RuleError);
    state = drawCard(state, "p2", state.public.deadline! - 1);
    expect(state.public.players[1]!.cursed).toBe(false);
    expect(state.public.log.some((event) => event.kind === "lift")).toBe(true);
  });

  it("wastes a blind card that cannot be played, and plays one that can", () => {
    const state = curse(table([["cat-taco", "skip"], []], ["favor", "nope"]), "p1");
    const wasted = playCard(state, "p1", blindId(state, "p1", "cat-taco"), {}, 0);
    expect(wasted.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
    expect(wasted.public.discardPile.map((card) => card.type)).toEqual(["cat-taco"]);
    expect(playCard(state, "p1", blindId(state, "p1", "skip"), {}, 0).public.phase).toBe("pending");
    expect(() => playCombo(state, "p1", [faceDown(state, "p1", 0), faceDown(state, "p1", 1)], {}, 0)).toThrow(RuleError);
    // A face-down id from before the positions changed is refused.
    expect(() => playCard(wasted, "p1", faceDown(state, "p1", 0), {}, 0)).toThrow(RuleError);
  });

  it("really shuffles the hand when the curse lands, and again when it gains a card", () => {
    const ids = (state: GameState, playerId: string) => state.secret.hands[playerId]!.map((card) => card.id);
    const before = table([["curse"], ["skip", "favor", "nope", "see-3", "attack", "defuse"]], ["shuffle"]);
    const after = play(before, "p1", "curse", "p2");
    expect(ids(after, "p2")).not.toEqual(ids(before, "p2"));
    expect([...ids(after, "p2")].sort()).toEqual([...ids(before, "p2")].sort());
    expect(after.secret.rev!.p2).toBeGreaterThan(before.secret.rev?.p2 ?? 0);
  });

  it("sets off a Cat played blind, and a held Cat whose Streaking Cat is turned over", () => {
    const state = curse(table([["bomb", "streaking", "defuse"], []], ["favor", "nope"]), "p1");
    for (const type of ["bomb", "streaking"] as const) {
      expect(playCard(state, "p1", blindId(state, "p1", type), {}, 0).public).toMatchObject({ phase: "defuse", danger: { playerId: "p1", fromHand: true } });
    }
  });

  it("searches for a Defuse card by card, and owes a second Defuse for a second Cat", () => {
    let state = curse(table([["skip", "bomb", "streaking", "defuse", "defuse"], []], ["bomb", "favor"]), "p1");
    state = drawCard(state, "p1", 0);
    expect(state.public.phase).toBe("defuse");
    // A card that is no Defuse is wasted; the held Cat turned over waits its turn.
    for (const [type, at] of [["skip", 1], ["bomb", 2]] as const) state = defuse(state, "p1", blindId(state, "p1", type), at);
    expect(state.public.phase).toBe("defuse");
    state = defuse(state, "p1", blindId(state, "p1", "defuse"), 3);
    state = reinsertBomb(state, "p1", 0, 4);
    // The second Cat goes off next.
    expect(state.public).toMatchObject({ phase: "defuse", danger: { playerId: "p1", fromHand: true } });
    state = defuse(state, "p1", blindId(state, "p1", "defuse"), 5);
    state = reinsertBomb(state, "p1", 0, 6);
    expect(state.public.phase).toBe("turn");
    expect(state.public.players[0]!.cursed).toBe(true);
  });

  it("turns cards over by itself on timeout until a Defuse shows", () => {
    let state = curse(table([["skip", "favor", "defuse"], []], ["bomb", "favor"]), "p1");
    state = drawCard(state, "p1", 0);
    state = advance(state, state.public.deadline!, seeded(9));
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 1, danger: null });
    expect(allCards(state).length).toBe(allCards(table([["skip"], []], [])).length);
  });
});

describe("an eliminated player's extra Cats", () => {
  it("go back into the pile, so it never runs out while players are alive", () => {
    // Cursed, hiding one Cat: draws a second, turns the Streaking Cat over, and gives up.
    let state = curse(table([["streaking", "bomb", "defuse"], ["skip"], ["skip"]], ["bomb", "bomb", "favor"]), "p1");
    state = drawCard(state, "p1", 0);
    state = defuse(state, "p1", blindId(state, "p1", "streaking"), 1);
    state = giveUp(state, "p1", 2);
    expect(state.public.players[0]!.alive).toBe(false);
    // Three Cats for three seats: one left with the player, the held one is back.
    expect(state.secret.drawPile.filter((card) => card.type === "bomb")).toHaveLength(2);
    expect(bombsInPile(state.public)).toBe(2);
    expect(state.public.discardPile.every((card) => card.type !== "bomb")).toBe(true);
    expect(state.public.log.some((event) => event.kind === "cats-back")).toBe(true);
  });
});

it("starts a Streaking game through createGame", () => {
  expect(createGame("original", ["a", "b"], seeded(), 0, { streaking: true }).public.streaking).toBe(true);
});
