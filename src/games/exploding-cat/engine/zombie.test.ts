/** The Zombie Kittens expansion (docs/research/zombie-expansions.md §2 and §3). Full random games are in conservation.test.ts. */

import { describe, expect, it } from "vitest";
import type { CardType } from "../cards";
import { bombsInPile, deal, RuleError } from "../rules";
import { describeEvent } from "../log";
import {
  advance, blindId, chooseTarget, collectGarbage, defuse, digDeeper, drawCard, giveUp, passNope, playCard, playCombo, playNope, reinsertBomb, revivePlayer, type GameState,
} from "./engine";
import { allCards, cardId, rig, seeded } from "./testing";

const random = seeded(7);
/** Lets the Nope window run out. */
const run = (state: GameState) => advance(state, state.public.deadline!, random);
const play = (state: GameState, player: string, type: CardType, choice: { targetId?: string } = {}) => playCard(state, player, cardId(state, player, type), choice, 0);
const types = (state: GameState, player: string) => state.secret.hands[player]!.map((card) => card.type);
const ids = (state: GameState) => allCards(state).map((card) => card.id).sort();
const seat = (state: GameState, player: string) => state.public.players.find((other) => other.id === player)!;

/** p3 has drawn a Cat and given up: dead, hand kept, and p1 to play. */
function withDead(hands: CardType[][], drawPile: CardType[], packs: { streaking?: boolean; barking?: boolean } = {}): GameState {
  const state = table(hands, drawPile, packs);
  state.public.currentPlayerIndex = 2;
  const out = giveUpOrLose(drawCard(state, "p3", 0), "p3");
  expect(out.public.currentPlayerIndex).toBe(0);
  return out;
}

/** Party Pack with the Zombie expansion, plus any other packs. */
function table(hands: CardType[][], drawPile: CardType[], packs: { imploding?: boolean; streaking?: boolean; barking?: boolean } = {}): GameState {
  return rig("party-pack", hands, drawPile, packs.imploding, packs.streaking, packs.barking, true);
}

function giveUpOrLose(state: GameState, player: string) {
  return state.public.phase === "defuse" ? giveUp(state, player, 0) : state;
}

describe("dead players", () => {
  it("keep their hand, with the Cat face up in front of them", () => {
    const state = withDead([["skip"], ["skip"], ["nope", "favor"]], ["bomb", "skip", "bomb"]);
    expect(seat(state, "p3")).toMatchObject({ alive: false, handCount: 2, bomb: { type: "bomb" } });
    expect(types(state, "p3")).toEqual(["nope", "favor"]);
    expect(bombsInPile(state.public)).toBe(1);
  });

  it("may Nope and play NOW cards, nothing else", () => {
    let state = withDead([["skip"], ["skip"], ["nope", "shuffle-now", "see-3"]], ["bomb", "skip", "favor", "bomb"]);
    expect(() => play(state, "p3", "see-3")).toThrow(RuleError);
    state = play(state, "p3", "shuffle-now");
    expect(state.public.pending).toMatchObject({ actorId: "p3", type: "shuffle-now" });
    state = run(state);
    expect(state.public.phase).toBe("turn");
    state = play(state, "p1", "skip");
    state = playNope(state, "p3", cardId(state, "p3", "nope"), 0);
    expect(run(state).public.currentPlayerIndex).toBe(0);
  });

  it("cannot be asked for cards", () => {
    const state = withDead([["favor", "cat-taco", "cat-taco"], ["skip"], ["skip"]], ["bomb", "skip", "bomb"]);
    expect(() => play(state, "p1", "favor", { targetId: "p3" })).toThrow(RuleError);
    expect(() => playCombo(state, "p1", state.secret.hands.p1!.slice(1).map((card) => card.id), { targetId: "p3" }, 0)).toThrow(RuleError);
  });

  it("leaves the last living player as winner", () => {
    const state = table([["skip"], ["zombie"]], ["bomb"]);
    const over = drawCard(state, "p1", 0);
    expect(over.public).toMatchObject({ phase: "game-over", winnerId: "p2" });
    expect(types(over, "p1")).toEqual(["skip"]);
  });
});

describe("Zombie Kitten", () => {
  const twoDown = () => withDead([["zombie", "skip"], ["skip"], ["favor"]], ["bomb", "bomb", "skip", "see-3"]);

  it("is a plain Defuse while nobody is dead", () => {
    let state = drawCard(table([["zombie"], ["skip"]], ["bomb", "skip"]), "p1", 0);
    state = defuse(state, "p1", cardId(state, "p1", "zombie"), 0);
    expect(state.public.phase).toBe("reinsert");
    expect(reinsertBomb(state, "p1", 1, 0).public).toMatchObject({ phase: "turn", currentPlayerIndex: 1 });
  });

  it("revives a dead player and puts both Cats back where its player chooses", () => {
    let state = twoDown();
    const before = ids(state);
    state = drawCard(state, "p1", 0);
    state = defuse(state, "p1", cardId(state, "p1", "zombie"), 0);
    expect(state.public.phase).toBe("revive");
    expect(() => revivePlayer(state, "p1", "p2", 0)).toThrow(RuleError);
    expect(() => revivePlayer(state, "p2", "p3", 0)).toThrow(RuleError);
    state = revivePlayer(state, "p1", "p3", 0);
    expect(seat(state, "p3")).toMatchObject({ alive: true, bomb: null });
    expect(ids(state)).toEqual(before);
    expect(bombsInPile(state.public)).toBe(state.secret.drawPile.filter((card) => card.type === "bomb").length);
    state = reinsertBomb(state, "p1", 0, 0);
    expect(state.public.phase).toBe("reinsert");
    state = reinsertBomb(state, "p1", state.public.drawPileCount, 0);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 1, danger: null });
    expect(state.secret.drawPile.map((card) => card.type)).toEqual(["bomb", "skip", "see-3", "bomb"]);
    expect(types(state, "p3")).toEqual(["favor"]);
    expect(ids(state)).toEqual(before);
    expect(JSON.stringify(state.public)).not.toContain("buried");
  });

  it("is finished by the clock: saved, a player revived, both Cats hidden", () => {
    let state = drawCard(twoDown(), "p1", 0);
    state = run(state);
    expect(state.public.phase).toBe("turn");
    expect(seat(state, "p3").alive).toBe(true);
    expect(state.secret.drawPile.filter((card) => card.type === "bomb")).toHaveLength(2);
  });

  it("may be left unused", () => {
    let state = drawCard(table([["zombie"], ["skip"], ["skip"]], ["bomb", "skip"]), "p1", 0);
    state = giveUp(state, "p1", 0);
    expect(seat(state, "p1").alive).toBe(false);
    expect(types(state, "p1")).toEqual(["zombie"]);
  });
});

describe("cards", () => {
  it("Attack of the Dead: three turns per dead player, stacking, and unplayable with none", () => {
    expect(() => play(table([["attack-dead"], ["skip"]], ["skip"]), "p1", "attack-dead")).toThrow(RuleError);
    let state = withDead([["attack-dead"], ["attack-dead"], ["skip"]], ["bomb", "skip", "bomb"]);
    state = run(play(state, "p1", "attack-dead"));
    expect(state.public).toMatchObject({ currentPlayerIndex: 1, turnsOwed: 3 });
    state = run(play(state, "p2", "attack-dead"));
    expect(state.public).toMatchObject({ currentPlayerIndex: 0, turnsOwed: 6 });
  });

  it("Feed the Dead: every other living player gives a card to the chosen dead player, played by a dead one too", () => {
    let state = withDead([["skip"], ["favor"], ["feed-dead"]], ["bomb", "skip", "bomb"]);
    expect(() => play(state, "p3", "feed-dead")).toThrow(RuleError);
    expect(() => play(state, "p3", "feed-dead", { targetId: "p2" })).toThrow(RuleError);
    state = run(play(state, "p3", "feed-dead", { targetId: "p3" }));
    expect(state.public.garbage!.waiting).toEqual(["p1", "p2"]);
    state = collectGarbage(state, "p1", cardId(state, "p1", "skip"), random, 0);
    state = collectGarbage(state, "p2", cardId(state, "p2", "favor"), random, 0);
    expect(types(state, "p3")).toEqual(["skip", "favor"]);
    expect(state.secret.lost!.p1).toMatchObject({ byId: "p3" });
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
  });

  it("Feed the Dead on one's own turn may choose the target afterwards", () => {
    let state = withDead([["feed-dead"], ["favor"], ["skip"]], ["bomb", "skip", "bomb"]);
    state = play(state, "p1", "feed-dead");
    expect(state.public.phase).toBe("target");
    state = run(chooseTarget(state, "p1", { targetId: "p3" }, 0));
    expect(state.public.garbage!.waiting).toEqual(["p2"]);
    expect(types(run(state), "p3")).toEqual(["skip", "favor"]);
  });

  it("Grave Robber: each dead player with cards puts one into the pile", () => {
    let state = withDead([["grave-robber"], ["skip"], ["favor"]], ["bomb", "skip", "bomb"]);
    const before = ids(state);
    state = run(play(state, "p1", "grave-robber"));
    expect(state.public.garbage!.waiting).toEqual(["p3"]);
    state = collectGarbage(state, "p3", cardId(state, "p3", "favor"), random, 0);
    expect(state.secret.drawPile.map((card) => card.type).sort()).toEqual(["bomb", "favor", "skip"]);
    expect(ids(state)).toEqual(before);
  });

  it("Clone copies the card under it", () => {
    let state = table([["skip"], ["clone"], ["clone"]], ["cat-taco", "favor"]);
    state = run(play(state, "p1", "skip"));
    state = run(play(state, "p2", "clone"));
    expect(state.public.currentPlayerIndex).toBe(2);
    // Not over another Clone.
    expect(() => play(state, "p3", "clone")).toThrow(RuleError);
  });

  it("Clone is refused out of turn, over nothing, and over a cat", () => {
    const state = table([["clone"], ["clone"]], ["skip"]);
    expect(() => play(state, "p1", "clone")).toThrow(RuleError);
    expect(() => play(state, "p2", "clone")).toThrow(RuleError);
    state.public.discardPile = [state.secret.removed.find((card) => card.type === "cat-taco")!];
    expect(() => play(state, "p1", "clone")).toThrow(RuleError);
  });

  it("Clone on a cat card of one's own makes a pair, and lies on top", () => {
    let state = rig("party-pack", [["clone", "cat-taco"], ["favor"]], ["skip"], false, false, false, true);
    state = playCombo(state, "p1", state.secret.hands.p1!.map((card) => card.id), { targetId: "p2" }, 0);
    expect(state.public.pending).toMatchObject({ combo: "pair" });
    expect(state.public.discardPile.map((card) => card.type)).toEqual(["cat-taco", "clone"]);
    const skip = table([["clone", "skip"], ["favor"]], ["cat-taco"]);
    expect(() => playCombo(skip, "p1", skip.secret.hands.p1!.map((card) => card.id), { targetId: "p2" }, 0)).toThrow(RuleError);
  });

  it("Clone over a Nope counters it on one's own turn", () => {
    let state = table([["skip", "clone"], ["nope"]], ["cat-taco", "favor"]);
    state = play(state, "p1", "skip");
    state = playNope(state, "p2", cardId(state, "p2", "nope"), 0);
    state = playNope(state, "p1", cardId(state, "p1", "clone"), 0);
    expect(run(state).public.currentPlayerIndex).toBe(1);
  });

  it("Clone over a Zombie Kitten defuses", () => {
    let state = table([["clone"], ["zombie"]], ["bomb", "skip"]);
    state.public.discardPile = state.secret.hands.p2!.splice(0, 1);
    state = drawCard(state, "p1", 0);
    state = defuse(state, "p1", cardId(state, "p1", "clone"), 0);
    expect(state.public.phase).toBe("reinsert");
  });

  it("Dig Deeper: keep the top card, or put it back and draw the next", () => {
    const dug = () => run(play(table([["dig-deeper"], ["skip"]], ["favor", "nope"]), "p1", "dig-deeper"));
    expect(dug().secret.peek).toMatchObject({ playerId: "p1", cards: [{ type: "favor" }] });
    const kept = digDeeper(dug(), "p1", "keep", 0);
    expect(types(kept, "p1")).toEqual(["favor"]);
    const deeper = digDeeper(dug(), "p1", "deeper", 0);
    expect(types(deeper, "p1")).toEqual(["nope"]);
    expect(deeper.secret.drawPile.map((card) => card.type)).toEqual(["favor"]);
    expect(deeper.secret.peek).toMatchObject({ playerId: "p1", cards: [{ type: "favor" }] });
    expect(deeper.public.currentPlayerIndex).toBe(1);
  });

  it("Dig Deeper does nothing over a last card", () => {
    const state = run(play(table([["dig-deeper"], ["skip"]], ["favor"]), "p1", "dig-deeper"));
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
  });

  it("Clairvoyance: shows its player only where the Cat went, until the pile changes", () => {
    let state = table([["zombie"], ["skip"], ["clairvoyance"]], ["bomb", "skip", "favor"]);
    expect(() => play(state, "p3", "clairvoyance")).toThrow(RuleError);
    state = drawCard(state, "p1", 0);
    state = reinsertBomb(defuse(state, "p1", cardId(state, "p1", "zombie"), 0), "p1", 1, 0);
    // The next turn is held, so this draw comes after the hold.
    const later = drawCard(state, "p2", 5000);
    expect(() => play(later, "p3", "clairvoyance")).toThrow(RuleError);
    state = run(play(state, "p3", "clairvoyance"));
    expect(state.secret.sight).toEqual({ p3: expect.objectContaining({ positions: [1], count: 3 }) });
    expect(JSON.stringify(state.public)).not.toContain("positions");
  });

  it.each([true, false])("holds the next turn for 5 s after the Cat is slipped back (somebody has Clairvoyance: %s)", (holder) => {
    let state = table([["zombie"], ["skip", "shuffle-now"], [holder ? "clairvoyance" : "favor"]], ["bomb", "skip", "favor", "see-3"]);
    state = drawCard(state, "p1", 0);
    state = reinsertBomb(defuse(state, "p1", cardId(state, "p1", "zombie"), 0), "p1", 3, 1000);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 1, holdUntil: 6000, deadline: 6000 + state.public.settings.turnMs });
    expect(() => drawCard(state, "p2", 5999)).toThrow("ditahan");
    expect(() => playCard(state, "p2", cardId(state, "p2", "skip"), {}, 5999)).toThrow("ditahan");
    // NOW cards and Nope go on, and resolving one does not eat into the held turn.
    let shuffled = playCard(state, "p2", cardId(state, "p2", "shuffle-now"), {}, 2000);
    shuffled = advance(shuffled, shuffled.public.deadline!, random);
    expect(shuffled.public).toMatchObject({ phase: "turn", deadline: 7000 + shuffled.public.settings.turnMs });
    expect(drawCard(state, "p2", 6000).public.currentPlayerIndex).toBe(2);
  });

  it("closes a Nope window once the dead holders have said no too", () => {
    let state = withDead([["skip"], ["favor"], ["nope"]], ["bomb", "skip", "bomb"]);
    state = play(state, "p1", "skip");
    expect(passNope(state, "p3", 0, random).public.phase).toBe("turn");
  });
});

describe("setup and the other packs", () => {
  const draw = (state: GameState, player: string) => drawCard(state, player, 0);
  const save = (state: GameState, player: string) => defuse(state, player, cardId(state, player, "zombie"), 0);

  it.each(["original", "party-pack"] as const)("%s: every Defuse out, one Zombie Kitten each and no spare", (profile) => {
    for (const players of [2, 3, 4, 5]) {
      const { hands, drawPile } = deal(profile, players, seeded(players), false, false, false, true);
      const dealt = [...hands.flat(), ...drawPile];
      expect(hands.map((hand) => hand.filter((card) => card.type === "zombie").length)).toEqual(Array(players).fill(1));
      expect(dealt.filter((card) => card.type === "zombie")).toHaveLength(players);
      expect(dealt.some((card) => card.type === "defuse")).toBe(false);
      expect(drawPile.filter((card) => card.type === "bomb")).toHaveLength(players - 1);
      expect(dealt.filter((card) => card.type === "clone")).toHaveLength(2);
      expect(dealt.filter((card) => card.type === "shuffle-now")).toHaveLength(1);
      for (const type of ["attack-dead", "grave-robber", "feed-dead", "super-skip"] as const) expect(dealt.some((card) => card.type === type)).toBe(players > 2);
    }
  });

  it("seats 2 to 5 on Original and Party Pack only", () => {
    expect(() => deal("party-pack", 6, seeded(), false, false, false, true)).toThrow(RuleError);
    expect(() => deal("original", 6, seeded(), true, false, false, true)).toThrow(RuleError);
    expect(() => deal("good-vs-evil", 3, seeded(), false, false, false, true)).toThrow(RuleError);
  });

  it("Imploding: the face-up Cat takes no Zombie Kitten, and returns face up with its revived victim", () => {
    let state = rig("party-pack", [["zombie"], ["skip"], ["zombie"]], ["imploding", "bomb", "skip"], true, false, false, true);
    state.secret.drawPile[0]!.faceUp = true;
    state.public.currentPlayerIndex = 2;
    state = draw(state, "p3");
    expect(seat(state, "p3")).toMatchObject({ alive: false, bomb: { type: "imploding" } });
    expect(types(state, "p3")).toEqual(["zombie"]);
    state = revivePlayer(save(draw(state, "p1"), "p1"), "p1", "p3", 0);
    state = reinsertBomb(reinsertBomb(state, "p1", 0, 0), "p1", 1, 0);
    expect(state.secret.drawPile.find((card) => card.type === "imploding")!.faceUp).toBe(true);
    expect(state.public.implodingFaceUp).toBe(true);
  });

  it("Streaking: a revived player whose Streaking Cat was taken blows up again at once", () => {
    let state = withDead([["zombie", "grave-robber"], ["skip"], ["streaking", "bomb"]], ["bomb", "bomb", "skip"], { streaking: true });
    expect(types(state, "p3")).toEqual(["streaking", "bomb"]);
    state = run(play(state, "p1", "grave-robber"));
    state = collectGarbage(state, "p3", cardId(state, "p3", "streaking"), random, 0);
    state.secret.drawPile.sort((a) => (a.type === "bomb" ? -1 : 1));
    state = revivePlayer(save(draw(state, "p1"), "p1"), "p1", "p3", 0);
    state = reinsertBomb(reinsertBomb(state, "p1", 0, 0), "p1", 0, 0);
    expect(seat(state, "p3").alive).toBe(false);
    expect(seat(state, "p3").bomb!.type).toBe("bomb");
  });

  it("Streaking: Feed the Dead takes no Exploding Cat", () => {
    let state = withDead([["feed-dead"], ["streaking", "bomb"], ["skip"]], ["bomb", "bomb", "skip"], { streaking: true });
    state = run(play(state, "p1", "feed-dead", { targetId: "p3" }));
    expect(() => collectGarbage(state, "p2", cardId(state, "p2", "bomb"), random, 0)).toThrow(RuleError);
    expect(types(run(state), "p3")).toEqual(["skip", "streaking"]);
  });

  it("Barking: a partner held by the dead stays secret, and the played Kitten waits", () => {
    let state = withDead([["barking"], ["skip"], ["barking"]], ["bomb", "skip", "bomb"], { barking: true });
    state = play(state, "p1", "barking");
    expect(seat(state, "p1").barking!.type).toBe("barking");
    expect(seat(state, "p3").alive).toBe(false);
  });

  it("Barking: its victim keeps both Kittens in front until revived, then both go into the pile", () => {
    let state = rig("original", [["barking", "barking"], ["zombie"], ["skip"]], ["skip", "bomb", "skip"], false, false, true, true);
    state = giveUpOrLose(play(state, "p1", "barking", { targetId: "p3" }), "p3");
    expect(seat(state, "p3").kittens).toHaveLength(2);
    expect(state.public.discardPile).toEqual([]);
    const before = ids(state);
    state = revivePlayer(save(draw(draw(state, "p1"), "p2"), "p2"), "p2", "p3", 0);
    state = reinsertBomb(reinsertBomb(reinsertBomb(state, "p2", 0, 0), "p2", 1, 0), "p2", 2, 0);
    expect(seat(state, "p3")).toMatchObject({ alive: true });
    expect(seat(state, "p3").kittens).toBeUndefined();
    expect(state.secret.drawPile.filter((card) => card.type === "barking")).toHaveLength(2);
    // Not "Bury": nothing on top moved, so what a bot suspects there stays.
    expect(state.public.log.map((event) => event.kind).filter((kind) => kind === "bury" || kind === "kitten-back")).toEqual(["kitten-back", "kitten-back"]);
    expect(ids(state)).toEqual(before);
  });

  it("Barking: a Zombie Kitten against it revives too, and nobody's turn ends with the reinsertion", () => {
    let state = rig("original", [["barking", "barking"], ["zombie"], ["skip"]], ["bomb", "skip"], false, false, true, true);
    seat(state, "p3").alive = false;
    seat(state, "p3").bomb = state.secret.drawPile.shift()!;
    state = save(play(state, "p1", "barking", { targetId: "p2" }), "p2");
    state = reinsertBomb(revivePlayer(state, "p2", "p3", 0), "p2", 0, 0);
    expect(state.public).toMatchObject({ phase: "turn", currentPlayerIndex: 0 });
    expect(seat(state, "p3").alive).toBe(true);
  });

  it("Tower of Power, curse, and marks stay with the dead", () => {
    let state = rig("original", [["skip"], ["skip"], ["favor"]], ["bomb", "skip", "bomb"], false, true, true, true);
    state.public.stash!.ownerId = "p3";
    state.secret.stash = state.secret.removed.splice(0, 2);
    seat(state, "p3").cursed = true;
    state.secret.hands.p3![0]!.marked = true;
    state.public.currentPlayerIndex = 2;
    state = draw(state, "p3");
    expect(seat(state, "p3")).toMatchObject({ alive: false, cursed: true });
    expect(state.public.stash).toEqual({ ownerId: "p3", count: 2 });
    expect(state.secret.hands.p3![0]!.marked).toBe(true);
  });

  it("a cursed dead player plays NOW cards blind and loses the rest", () => {
    let state = withDead([["skip"], ["skip"], ["favor", "shuffle-now"]], ["bomb", "skip", "bomb"]);
    seat(state, "p3").cursed = true;
    state = playCard(state, "p3", blindId(state, "p3", 0), {}, 0);
    expect(state.public.phase).toBe("turn");
    expect(types(state, "p3")).toEqual(["shuffle-now"]);
    state = playCard(state, "p3", blindId(state, "p3", 0), {}, 0);
    expect(state.public.pending).toMatchObject({ actorId: "p3", type: "shuffle-now" });
  });

  it("Feed the Dead hides where a card landed from a cursed receiver", () => {
    let state = withDead([["feed-dead"], ["favor"], ["skip", "nope"]], ["bomb", "skip", "bomb"]);
    seat(state, "p3").cursed = true;
    const before = state.secret.rev?.p3 ?? 0;
    state = run(run(play(state, "p1", "feed-dead", { targetId: "p3" })));
    expect(state.secret.hands.p3).toHaveLength(3);
    expect(state.secret.rev!.p3).toBeGreaterThan(before);
  });
});

describe("edge cases found in review", () => {
  it("Feed the Dead: a cursed Streaking holder's blind Cat is swapped silently, and a lone Cat is not asked", () => {
    let state = withDead([["feed-dead"], ["streaking", "bomb"], ["nope"]], ["bomb", "skip", "favor", "bomb"], { streaking: true });
    seat(state, "p2").cursed = true;
    state = run(play(state, "p1", "feed-dead", { targetId: "p3" }));
    const blind = blindId(state, "p2", types(state, "p2").indexOf("bomb"));
    expect(advance(state, state.public.deadline!, random).public.phase).not.toBe("garbage");
    const given = collectGarbage(state, "p2", blind, random, 0);
    expect(types(given, "p3")).toContain("streaking");
    expect(given.secret.lost?.p2).toBeUndefined();

    const lone = withDead([["feed-dead"], ["bomb"], ["nope"]], ["bomb", "skip", "favor"], { streaking: true });
    lone.public.pending = { id: 1, actorId: "p1", type: "feed-dead", combo: null, targetId: "p3", named: null, discardId: null, nopes: 0, lastNoperId: null };
    lone.public.phase = "pending";
    expect(run(lone).public.garbage).toBeFalsy();
  });

  it("a cursed dead player never takes the living player's time", () => {
    let state = withDead([["skip"], ["favor"], ["feed-dead"]], ["bomb", "skip", "bomb"]);
    seat(state, "p3").cursed = true;
    const fed = playCard(state, "p3", blindId(state, "p3", 0), {}, 100);
    expect(fed.public).toMatchObject({ phase: "pending", pending: { type: "feed-dead", targetId: "p3" } });

    state = withDead([["skip"], ["favor"], ["favor"]], ["bomb", "skip", "bomb"]);
    seat(state, "p3").cursed = true;
    const wasted = playCard(state, "p3", blindId(state, "p3", 0), {}, 100);
    expect(wasted.public).toMatchObject({ phase: "turn", deadline: state.public.deadline });
    const window = play(state, "p1", "skip");
    const guessed = playNope(window, "p3", blindId(window, "p3", 0), 100);
    expect(guessed.public).toMatchObject({ phase: "pending", deadline: window.public.deadline });
  });

  it("two face-up Barking Kittens among the living can be played on each other", () => {
    const state = table([["skip"], ["favor"]], ["skip", "bomb"], { barking: true });
    const [one, two] = state.secret.removed.filter((card) => card.type === "barking");
    state.secret.removed = state.secret.removed.filter((card) => card !== one && card !== two);
    seat(state, "p1").barking = one!;
    seat(state, "p2").barking = two!;
    expect(() => playCard(state, "p2", two!.id, { targetId: "p1" }, 0)).toThrow(RuleError);
    expect(() => playCard(state, "p1", one!.id, {}, 0)).toThrow(RuleError);
    const out = playCard(state, "p1", one!.id, { targetId: "p2" }, 0);
    expect(out.public).toMatchObject({ phase: "game-over", winnerId: "p1" });
    expect(ids(out)).toEqual(ids(state));
  });

  it("Clairvoyance follows the latest defuse only, also when the pile did not change in between", () => {
    let state = table([["zombie"], ["zombie", "skip"], ["skip"]], ["bomb", "skip", "favor"]);
    state = drawCard(state, "p1", 0);
    state = reinsertBomb(defuse(state, "p1", cardId(state, "p1", "zombie"), 0), "p1", 0, 0);
    const bomb = state.secret.removed.find((card) => card.type === "bomb")!;
    state.secret.removed = state.secret.removed.filter((card) => card !== bomb);
    // A Cat going off from the hand: nothing is drawn.
    state.public.phase = "defuse";
    state.public.danger = { playerId: "p2", source: "bomb", bomb, fromHand: true };
    state = reinsertBomb(defuse(state, "p2", cardId(state, "p2", "zombie"), 0), "p2", 3, 0);
    expect(state.secret.buried).toEqual({ by: "p2", cardIds: [bomb.id] });
  });

  it("names the card in the public log", () => {
    const last = (state: GameState, kind: string) => describeEvent(state.public.log.findLast((event) => event.kind === kind)!, (id) => id);
    let robbed = withDead([["grave-robber"], ["skip"], ["favor"]], ["bomb", "skip", "bomb"]);
    robbed = run(play(robbed, "p1", "grave-robber"));
    robbed = collectGarbage(robbed, "p3", cardId(robbed, "p3", "favor"), random, 0);
    expect(last(robbed, "grave-robber")).toContain("Grave Robber");

    let saved = drawCard(table([["zombie"], ["skip"]], ["bomb", "skip"]), "p1", 0);
    saved = advance(saved, saved.public.deadline!, random);
    expect(last(saved, "auto-defuse")).toContain("Zombie Kitten");

    const noped = table([["skip"], ["clone"]], ["skip", "bomb"]);
    const nope = noped.secret.removed.find((card) => card.type === "nope")!;
    noped.secret.removed = noped.secret.removed.filter((card) => card !== nope);
    noped.public.discardPile = [nope];
    noped.public.currentPlayerIndex = 1;
    noped.public.pending = { id: 1, actorId: "p1", type: "skip", combo: null, targetId: null, named: null, discardId: null, nopes: 0, lastNoperId: null };
    noped.public.phase = "pending";
    expect(last(playNope(noped, "p2", cardId(noped, "p2", "clone"), 0), "nope")).toContain("Clone");
  });

  it("revived holding an unprotected Exploding Cat: out again at once, no Zombie Kitten", () => {
    let state = withDead([["zombie"], ["skip"], ["zombie", "favor"]], ["bomb", "bomb", "bomb", "skip"], { streaking: true });
    const held = state.secret.drawPile.find((card) => card.type === "bomb")!;
    state.secret.drawPile = state.secret.drawPile.filter((card) => card !== held);
    state.secret.hands.p3!.push(held);
    const before = ids(state);
    state = drawCard(state, "p1", 0);
    state = revivePlayer(defuse(state, "p1", cardId(state, "p1", "zombie"), 0), "p1", "p3", 0);
    expect(seat(state, "p3")).toMatchObject({ alive: false, bomb: { id: held.id } });
    expect(state.public.phase).toBe("reinsert");
    expect(ids(state)).toEqual(before);
  });
});
