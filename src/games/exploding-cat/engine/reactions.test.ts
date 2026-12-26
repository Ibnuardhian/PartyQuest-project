import { describe, expect, it } from "vitest";
import type { CardType } from "../cards";
import { comboOf, RuleError, UNTIMED_MS } from "../rules";
import {
  advance, chooseTarget, createGame, currentPlayerId, defuse, drawCard, playCard, pickCard, playCombo, playNope, reinsertBomb, answerDuel, giveCard, giveUp, placeCharms, placeHeld, reorderTop, waitingOn, type Choice, type GameState,
} from "./engine";
import { allCards, cardId, rig, seeded } from "./testing";

const random = seeded(3);
const types = (cards: { type: CardType }[]) => cards.map((card) => card.type);
const hand = (state: GameState, id: string) => types(state.secret.hands[id]!);
const expire = (state: GameState) => advance(state, state.public.deadline!, random);
const kinds = (state: GameState) => state.public.log.map((event) => event.kind);
const nope = (state: GameState, id: string, now = 0) => playNope(state, id, cardId(state, id, "nope"), now);
const ids = (state: GameState, playerId: string, wanted: CardType[]) => {
  const left = [...state.secret.hands[playerId]!];
  return wanted.map((type) => left.splice(left.findIndex((card) => card.type === type), 1)[0]!.id);
};
const combo = (state: GameState, wanted: CardType[], choice: Choice) => playCombo(state, "p1", ids(state, "p1", wanted), choice, 0);

function rejects(state: GameState, action: () => unknown) {
  const before = structuredClone(state);
  expect(action).toThrow(RuleError);
  expect(state).toEqual(before);
}

describe("Nope window", () => {
  const table = (seconds?: number) => {
    const state = rig("original", [["skip", "nope"], ["nope", "nope"], ["nope"]], ["shuffle", "favor"]);
    if (seconds) state.public.settings.nopeMs = seconds * 1000;
    return playCard(state, "p1", cardId(state, "p1", "skip"), {}, 100);
  };

  it("lasts 5 s by default, or the host's 2 or 3, and reads a stored 7 as 5", () => {
    const make = (settings: object) => createGame("original", ["a", "b"], seeded(), 0, settings).public.settings;
    expect(make({})).toEqual({ nopeMs: 5000, turnMs: 30000 });
    expect(make({ nopeSeconds: 3, turnSeconds: 60 })).toEqual({ nopeMs: 3000, turnMs: 60000 });
    expect(make({ nopeSeconds: 2 }).nopeMs).toBe(2000);
    expect([7, 10].map((nopeSeconds) => make({ nopeSeconds }).nopeMs)).toEqual([7000, 10000]);
    expect(make({ turnSeconds: 0 }).turnMs).toBe(UNTIMED_MS);
    for (const settings of [{ nopeSeconds: 4 }, { turnSeconds: 9 }, { turnSeconds: 121 }, { turnSeconds: 30.5 }]) expect(() => make(settings)).toThrow(RuleError);
    expect(table().public.deadline).toBe(5100);
    expect(table(7).public.deadline).toBe(7100);
  });

  it("holds the effect back until the deadline", () => {
    const state = table();
    expect(advance(state, 5099, random)).toBe(state);
    expect(currentPlayerId(advance(state, 5100, random))).toBe("p2");
    rejects(state, () => nope(state, "p2", 5100));
    rejects(state, () => drawCard(state, "p1", 200));
  });

  it("opens whether or not anyone holds a Nope", () => {
    const state = rig("original", [["skip"], []], ["shuffle"]);
    const played = playCard(state, "p1", cardId(state, "p1", "skip"), {}, 0);
    expect(played.public).toMatchObject({ phase: "pending", deadline: 5000 });
  });

  it("chains, reopening each time: odd cancels, even goes through", () => {
    const once = nope(table(), "p2", 4000);
    expect(once.public).toMatchObject({ deadline: 9000, pending: { nopes: 1, lastNoperId: "p2" } });
    const cancelled = expire(once);
    expect(cancelled.public).toMatchObject({ phase: "turn", pending: null });
    expect(currentPlayerId(cancelled)).toBe("p1");
    expect(types(cancelled.public.discardPile)).toEqual(["skip", "nope"]);
    expect(kinds(cancelled)).toEqual(["play", "nope", "cancelled"]);
    const twice = nope(once, "p1", 8000);
    expect(currentPlayerId(expire(twice))).toBe("p2");
    expect(currentPlayerId(expire(nope(twice, "p3", 9000)))).toBe("p1");
  });

  it("refuses to answer one's own card, without a Nope, or with another card", () => {
    const state = table();
    rejects(state, () => nope(state, "p1"));
    const once = nope(state, "p2");
    // p2 still holds a second Nope, so only the "own card" rule can refuse it.
    rejects(once, () => nope(once, "p2"));
    rejects(once, () => playNope(once, "p3", "nothing", 0));
    const other = rig("original", [["skip"], ["favor"]], ["shuffle"]);
    const played = playCard(other, "p1", cardId(other, "p1", "skip"), {}, 0);
    rejects(played, () => playNope(played, "p2", cardId(played, "p2", "favor"), 0));
  });

  it("does not open for a defuse", () => {
    const state = drawCard(rig("original", [["defuse"], ["nope"]], ["bomb", "skip"]), "p1", 0);
    const next = defuse(state, "p1", cardId(state, "p1", "defuse"), 0);
    expect(next.public.phase).toBe("reinsert");
    rejects(next, () => nope(next, "p2"));
  });

  it("cancels an Armageddon before the charms leave the playmat", () => {
    const state = rig("good-vs-evil", [["armageddon"], ["nope"]], ["favor"]);
    const next = expire(nope(playCard(state, "p1", cardId(state, "p1", "armageddon"), { targetId: "p2" }, 0), "p2"));
    expect(next.public.phase).toBe("turn");
    expect(next.public.playmat).toHaveLength(2);
  });

  it("finds nothing when the target spent their last card during the window", () => {
    for (const [profile, cards, choice] of [
      ["original", ["favor"], {}],
      ["original", ["skip", "skip"], {}],
      ["original", ["cat-taco", "cat-taco", "cat-taco"], { named: "nope" }],
    ] as const) {
      const state = rig(profile, [[...cards, "nope"], ["nope"]], ["shuffle"]);
      const options = { targetId: "p2", ...choice };
      const played = cards.length === 1 ? playCard(state, "p1", cardId(state, "p1", "favor"), options, 0) : combo(state, [...cards], options);
      const next = expire(nope(nope(played, "p2"), "p1"));
      expect(next.public.phase).toBe("turn");
      expect(hand(next, "p1")).toEqual([]);
      expect(kinds(next).at(-1)).toBe("no-card");
    }
  });
});

describe("combo titles", () => {
  it.each([
    [["skip", "skip"], "pair"],
    [["defuse", "defuse", "defuse"], null],
    [["skip", "skip", "gold-charm"], null],
    [["cat-taco", "cat-taco", "cat-taco"], "triple"],
    [["cat-feral", "cat-feral", "gold-charm"], "triple"],
    [["nope", "nope"], "pair"],
    [["cat-taco", "cat-feral"], "pair"],
    [["cat-feral", "cat-feral"], "pair"],
    [["cat-taco", "cat-feral", "cat-feral"], "triple"],
    [["skip", "cat-feral"], null],
    [["cat-taco", "cat-melon"], null],
    [["skip", "gold-charm"], "pair"],
    [["cat-taco", "cat-feral", "gold-charm"], "triple"],
    [["nope", "gold-charm"], null],
    [["skip", "nope", "favor", "defuse", "attack"], null],
    [["skip", "nope", "favor", "cat-feral", "gold-charm"], null],
    [["cat-taco", "cat-melon", "cat-feral", "cat-feral", "nope"], null],
    [["cat-taco", "cat-melon", "cat-potato", "cat-beard", "cat-rainbow"], "five"],
    [["cat-taco", "cat-melon", "cat-feral", "cat-feral", "gold-charm"], "five"],
    [["cat-taco", "cat-taco", "cat-melon", "cat-beard", "cat-feral"], null],
    [["skip", "skip", "favor", "defuse", "attack"], null],
    [["skip"], null],
    [["skip", "skip", "skip", "skip"], null],
  ] as [CardType[], string | null][])("%j is %s", (cards, expected) => {
    expect(comboOf(cards)).toBe(expected);
  });
});

describe("combos", () => {
  for (const profile of ["original", "party-pack", "good-vs-evil"] as const) {
    it(`${profile}: pair steals a face-down card, triple asks by name, five takes from the discard pile`, () => {
      const spark = "cat-taco";
      const picking = expire(combo(rig(profile, [[spark, spark], ["favor"]], ["shuffle"]), [spark, spark], { targetId: "p2" }));
      expect(picking.public.phase).toBe("pick");
      const pair = pickCard(picking, "p1", 0, 0);
      expect(hand(pair, "p1")).toEqual(["favor"]);
      expect(hand(pair, "p2")).toEqual([]);

      const triple = (named: CardType) => expire(combo(rig(profile, [[spark, spark, spark], ["favor", "defuse"]], ["shuffle"]), [spark, spark, spark], { targetId: "p2", named }));
      expect(hand(triple("defuse"), "p1")).toEqual(["defuse"]);
      expect(hand(triple("defuse"), "p2")).toEqual(["favor"]);
      expect(hand(triple("nope"), "p1")).toEqual([]);
      expect(kinds(triple("nope")).at(-1)).toBe("no-card");

      const five: CardType[] = ["cat-taco", "cat-melon", "cat-potato", "cat-beard", profile === "good-vs-evil" ? "cat-feral" : "cat-rainbow"];
      const state = rig(profile, [five, []], ["shuffle"]);
      state.public.discardPile = state.secret.removed.splice(state.secret.removed.findIndex((card) => card.type === "defuse"), 1);
      const taken = expire(combo(state, five, { discardId: state.public.discardPile[0]!.id }));
      expect(hand(taken, "p1")).toEqual(["defuse"]);
      expect(types(taken.public.discardPile).sort()).toEqual([...five].sort());
      expect(currentPlayerId(taken)).toBe("p1");
    });
  }

  it("sends the gold charm back to the playmat", () => {
    const next = pickCard(expire(combo(rig("good-vs-evil", [["gold-charm", "favor"], ["nope"]], ["shuffle"]), ["gold-charm", "favor"], { targetId: "p2" })), "p1", 0, 0);
    expect(types(next.public.playmat)).toContain("gold-charm");
    expect(types(next.public.discardPile)).toEqual(["favor"]);
    expect(hand(next, "p1")).toEqual(["nope"]);
  });

  it("can be noped, and the cards stay spent", () => {
    const next = expire(nope(combo(rig("original", [["skip", "skip"], ["nope"]], ["shuffle"]), ["skip", "skip"], { targetId: "p2" }), "p2"));
    expect(hand(next, "p1")).toEqual([]);
    expect(types(next.public.discardPile)).toEqual(["skip", "skip", "nope"]);
  });

  it("rejects bad combos and choices", () => {
    const state = rig("original", [["cat-taco", "cat-taco", "cat-taco", "favor"], ["nope"], []], ["shuffle"]);
    const [a, b, c, d] = ids(state, "p1", ["cat-taco", "cat-taco", "cat-taco", "favor"]) as [string, string, string, string];
    for (const cards of [[a], [a, a], [a, d], [a, "x"]]) rejects(state, () => playCombo(state, "p1", cards, { targetId: "p2" }, 0));
    rejects(state, () => playCombo(state, "p2", [a, b], { targetId: "p1" }, 0));
    for (const choice of [{ targetId: "p1" }, { targetId: "p3" }, { targetId: "p2", named: "nope" as const }, { discardId: a }]) {
      rejects(state, () => playCombo(state, "p1", [a, b], choice, 0));
    }
    for (const choice of [{ targetId: "p2" }, { named: "nope" as const }, { targetId: "p2", named: "bomb" as const }, { targetId: "p2", named: "armageddon" as const }]) {
      rejects(state, () => playCombo(state, "p1", [a, b, c], choice, 0));
    }
    const gve = rig("good-vs-evil", [["cat-taco", "cat-taco", "cat-taco"], ["favor"]], ["shuffle"]);
    const triple = gve.secret.hands.p1!.map((card) => card.id);
    rejects(gve, () => playCombo(gve, "p1", triple, { targetId: "p2", named: "burnt-charm" }, 0));
    expect(playCombo(gve, "p1", triple, { targetId: "p2", named: "gold-charm" }, 0).public.phase).toBe("pending");
    const five = rig("original", [["cat-taco", "cat-melon", "cat-potato", "cat-beard", "cat-rainbow"], []], ["skip"]);
    const cards = five.secret.hands.p1!.map((card) => card.id);
    rejects(five, () => playCombo(five, "p1", cards, {}, 0));
    rejects(five, () => playCombo(five, "p1", cards, { discardId: cards[0]! }, 0));
  });
});

describe("timeouts", () => {
  const logged = (state: GameState, phase: string, playerId: string) =>
    expect(state.public.log).toContainEqual(expect.objectContaining({ kind: "timeout", phase, playerId }));

  it("turn: draws normally", () => {
    const state = rig("original", [["skip"], []], ["favor", "nope"]);
    expect(advance(state, 29999, random)).toBe(state);
    rejects(state, () => drawCard(state, "p1", 30000));
    const next = advance(state, 30000, random);
    expect(hand(next, "p1")).toEqual(["skip", "favor"]);
    expect(currentPlayerId(next)).toBe("p2");
    expect(next.public.deadline).toBe(60000);
    logged(next, "turn", "p1");
  });

  it("target: cancels, keeping every card in hand", () => {
    const state = rig("original", [["skip", "skip"], ["nope"]], ["favor"]);
    const waiting = combo(state, ["skip", "skip"], {});
    expect(waiting.public).toMatchObject({ phase: "target", pending: null, discardPile: [] });
    rejects(waiting, () => chooseTarget(waiting, "p2", { targetId: "p1" }, 0));
    rejects(waiting, () => chooseTarget(waiting, "p1", {}, 0));
    expect(chooseTarget(waiting, "p1", { targetId: "p2" }, 0).public.phase).toBe("pending");
    const next = expire(waiting);
    expect(next.public.phase).toBe("turn");
    expect(next.secret.staged).toBeNull();
    expect(hand(next, "p1")).toEqual(["skip", "skip"]);
    logged(next, "target", "p1");
  });

  it("favor: the target gives a random card", () => {
    const state = rig("original", [["favor"], ["skip", "nope"]], ["shuffle"]);
    const next = expire(expire(playCard(state, "p1", cardId(state, "p1", "favor"), { targetId: "p2" }, 0)));
    expect(next.public.phase).toBe("turn");
    expect(hand(next, "p1")).toHaveLength(1);
    expect(hand(next, "p2")).toHaveLength(1);
    logged(next, "favor", "p2");
  });

  it("alter: keeps the order", () => {
    const state = rig("party-pack", [["alter-3"], []], ["skip", "nope", "favor"]);
    const next = expire(expire(playCard(state, "p1", cardId(state, "p1", "alter-3"), {}, 0)));
    expect(next.public.phase).toBe("turn");
    expect(types(next.secret.drawPile)).toEqual(["skip", "nope", "favor"]);
    logged(next, "alter", "p1");
  });

  it("mandatory choices: heck and both duel steps are made at random", () => {
    const heck = rig("good-vs-evil", [["raising-heck"], []], ["favor", "nope"]);
    const placed = expire(expire(playCard(heck, "p1", cardId(heck, "p1", "raising-heck"), {}, 0)));
    expect(currentPlayerId(placed)).toBe("p2");
    expect(allCards(placed)).toHaveLength(55);
    logged(placed, "heck", "p1");

    const duel = rig("good-vs-evil", [["armageddon"], ["defuse"], []], ["favor"]);
    let next = expire(playCard(duel, "p1", cardId(duel, "p1", "armageddon"), { targetId: "p2" }, 0));
    next = expire(expire(next));
    expect(next.public.lastDuel).not.toBeNull();
    logged(next, "duel-place", "p1");
    logged(next, "duel-swap", "p2");
  });

  it("bomb while holding a Defuse: uses it and reinserts at random, and says so", () => {
    const state = drawCard(rig("original", [["defuse", "skip"], []], ["bomb", "nope", "favor"]), "p1", 0);
    const next = expire(state);
    expect(hand(next, "p1")).toEqual(["skip"]);
    expect(types(next.public.discardPile)).toEqual(["defuse"]);
    expect(types(next.secret.drawPile)).toContain("bomb");
    expect(currentPlayerId(next)).toBe("p2");
    expect(kinds(next)).toEqual(["bomb", "timeout", "auto-defuse", "defuse", "reinsert"]);
    expect(JSON.stringify(next.public.log)).not.toContain("position");
  });

  it("uses the Defuse before the gold charm, and the charm when it is all there is", () => {
    const both = expire(drawCard(rig("good-vs-evil", [["gold-charm", "defuse"], []], ["bomb"]), "p1", 0));
    expect(hand(both, "p1")).toEqual(["gold-charm"]);
    const charm = expire(drawCard(rig("good-vs-evil", [["gold-charm"], []], ["bomb"]), "p1", 0));
    expect(charm.public.players[0]!.alive).toBe(true);
    expect(types(charm.public.playmat)).toContain("gold-charm");
  });

  it("reinsertion: a random gap", () => {
    const drawn = drawCard(rig("original", [["defuse"], []], ["bomb", "nope", "favor"]), "p1", 0);
    const waiting = defuse(drawn, "p1", cardId(drawn, "p1", "defuse"), 0);
    rejects(waiting, () => reinsertBomb(waiting, "p1", 0, 30000));
    const gaps = new Set([1, 2, 3, 4, 5, 6].map((seed) => types(advance(waiting, 30000, seeded(seed * 1_000_003)).secret.drawPile).indexOf("bomb")));
    expect(gaps.size).toBeGreaterThan(1);
    logged(expire(waiting), "reinsert", "p1");
  });

  it("window: closing is not logged as a timeout", () => {
    const state = rig("original", [["skip"], []], ["favor"]);
    expect(kinds(expire(playCard(state, "p1", cardId(state, "p1", "skip"), {}, 0)))).toEqual(["play"]);
  });

  it.each([
    ["original", "skip", "pair"],
    ["original", "cat-taco", "triple"],
    ["original", "favor", "single"],
    ["party-pack", "targeted-attack", "single"],
    ["good-vs-evil", "armageddon", "single"],
  ] as const)("%s: leaving %s (%s) without a target cannot stall the turn", (profile, type, shape) => {
    const count = { single: 1, pair: 2, triple: 3 }[shape];
    const state = rig(profile, [Array<CardType>(count).fill(type), ["favor"]], ["nope", "shuffle"]);
    const cards = state.secret.hands.p1!.map((card) => card.id);
    const start = (from: GameState, now: number) => (shape === "single" ? playCard(from, "p1", cards[0]!, {}, now) : playCombo(from, "p1", cards, {}, now));
    const waiting = start(state, 29000);
    expect(waiting.public).toMatchObject({ phase: "target", deadline: 30000 });
    const back = advance(waiting, 30000, random);
    expect(back.public).toMatchObject({ phase: "turn", deadline: 30000 });
    rejects(back, () => start(back, 30000));
    const next = advance(back, 30000, random);
    expect(currentPlayerId(next)).toBe("p2");
    expect(hand(next, "p1")).toHaveLength(count + 1);
  });

  it("keeps the newest 50 log entries", () => {
    const state = rig("original", [[], []], ["skip", "nope"]);
    state.public.log = Array.from({ length: 50 }, (_, index) => ({ seq: index + 1, kind: "nope" as const, playerId: "p1" }));
    const { log } = expire(state).public;
    expect(log).toHaveLength(50);
    expect([log[0]!.seq, log.at(-1)!.seq]).toEqual([3, 52]); // the timeout and the draw
  });
});

describe("deadlines", () => {
  const random0 = seeded();
  const close = (state: GameState) => advance(state, state.public.deadline!, random0);
  const start = (profile: Parameters<typeof rig>[0], type: CardType, options: Choice = {}, pile: CardType[] = ["favor", "nope"]) => {
    const state = rig(profile, [[type], ["nope", "defuse"]], pile);
    return playCard(state, "p1", cardId(state, "p1", type), options, 0);
  };
  const drawn = () => drawCard(rig("original", [["defuse"], []], ["bomb", "skip"]), "p1", 0);
  const defused = () => defuse(drawn(), "p1", cardId(drawn(), "p1", "defuse"), 0);
  const placing = () => close(start("good-vs-evil", "armageddon", { targetId: "p2" }));

  const cases: [string, () => GameState, (state: GameState, now: number) => GameState][] = [
    ["drawCard", () => rig("original", [[], []], ["skip"]), (s, now) => drawCard(s, "p1", now)],
    ["playCard", () => rig("original", [["skip"], []], ["favor"]), (s, now) => playCard(s, "p1", cardId(s, "p1", "skip"), {}, now)],
    ["playCombo", () => rig("original", [["skip", "skip"], ["favor"]], ["shuffle"]), (s, now) => playCombo(s, "p1", ids(s, "p1", ["skip", "skip"]), { targetId: "p2" }, now)],
    ["chooseTarget", () => start("original", "favor"), (s, now) => chooseTarget(s, "p1", { targetId: "p2" }, now)],
    ["playNope", () => start("original", "skip"), (s, now) => nope(s, "p2", now)],
    ["giveCard", () => close(start("original", "favor", { targetId: "p2" })), (s, now) => giveCard(s, "p2", cardId(s, "p2", "defuse"), now, seeded())],
    ["reorderTop", () => close(start("party-pack", "alter-3")), (s, now) => reorderTop(s, "p1", s.secret.peek!.cards.map((card) => card.id), now)],
    ["placeHeld", () => close(start("good-vs-evil", "raising-heck")), (s, now) => placeHeld(s, "p1", "keep", now)],
    ["placeCharms", placing, (s, now) => placeCharms(s, "p1", "gold-charm", now)],
    ["answerDuel", () => placeCharms(placing(), "p1", "gold-charm", 0), (s, now) => answerDuel(s, "p2", false, now)],
    ["defuse", drawn, (s, now) => defuse(s, "p1", cardId(s, "p1", "defuse"), now)],
    ["giveUp", drawn, (s, now) => giveUp(s, "p1", now)],
    ["reinsertBomb", defused, (s, now) => reinsertBomb(s, "p1", 0, now)],
  ];

  it.each(cases)("%s is refused at its deadline", (_, build, action) => {
    const state = build();
    const deadline = state.public.deadline!;
    expect(() => action(state, deadline - 1)).not.toThrow();
    rejects(state, () => action(state, deadline));
  });
});

describe("random choices", () => {
  /** Everything `pick` returns over twenty well-spread seeds. */
  const over = (pick: (randomInt: ReturnType<typeof seeded>) => string) =>
    new Set(Array.from({ length: 20 }, (_, seed) => pick(seeded((seed + 1) * 1_000_003)))).size;
  const timeout = (state: GameState, randomInt: ReturnType<typeof seeded>) => advance(state, state.public.deadline!, randomInt);
  const played = (profile: Parameters<typeof rig>[0], type: CardType, options: Choice = {}) => {
    const state = rig(profile, [[type], ["favor", "nope", "shuffle"]], ["favor", "defuse"]);
    return expire(playCard(state, "p1", cardId(state, "p1", type), options, 0));
  };

  it("pair steals any of the target's cards", () => {
    const state = rig("original", [["skip", "skip"], ["favor", "nope", "shuffle"]], ["defuse"]);
    const waiting = combo(state, ["skip", "skip"], { targetId: "p2" });
    expect(over((randomInt) => hand(timeout(timeout(waiting, randomInt), randomInt), "p1").join())).toBe(3);
  });

  it("favor timeout gives any card", () => {
    const state = played("original", "favor", { targetId: "p2" });
    expect(over((randomInt) => hand(timeout(state, randomInt), "p1").join())).toBe(3);
  });

  it("heck and both duel steps time out either way", () => {
    const heck = played("good-vs-evil", "raising-heck");
    expect(over((randomInt) => hand(timeout(heck, randomInt), "p1").join())).toBe(2);
    const placing = played("good-vs-evil", "armageddon", { targetId: "p2" });
    expect(over((randomInt) => timeout(placing, randomInt).secret.duel[0]!.type)).toBe(2);
    const swapping = placeCharms(placing, "p1", "gold-charm", 0);
    expect(over((randomInt) => timeout(swapping, randomInt).public.lastDuel!.goldHolderId)).toBe(2);
  });

  it("auto-defuse puts the bomb in any gap", () => {
    const state = drawCard(rig("original", [["defuse"], []], ["bomb", "nope", "favor", "skip"]), "p1", 0);
    expect(over((randomInt) => String(types(timeout(state, randomInt).secret.drawPile).indexOf("bomb")))).toBe(4);
  });
});

describe("picking a pair's card", () => {
  const picking = (hand: CardType[] = ["defuse", "skip", "favor", "nope"], seed = 1) =>
    advance(combo(rig("original", [["cat-taco", "cat-taco"], hand], ["shuffle"]), ["cat-taco", "cat-taco"], { targetId: "p2" }), 5000, seeded(seed));

  it("shuffles the victim's hand, then takes the card at the named position", () => {
    const orders = new Set([1, 2, 3, 4, 5, 6].map((seed) => types(picking(undefined, seed * 1_000_003).secret.hands.p2!).join()));
    expect(orders.size).toBeGreaterThan(1);
    const state = picking();
    expect(state.public).toMatchObject({ phase: "pick", deadline: 35_000 });
    expect(waitingOn(state)).toBe("p1");
    for (const index of [-1, 4, 0.5]) rejects(state, () => pickCard(state, "p1", index, 5000));
    rejects(state, () => pickCard(state, "p2", 0, 5000));
    const taken = state.secret.hands.p2![2]!;
    const next = pickCard(state, "p1", 2, 5000);
    expect(next.secret.hands.p1).toEqual([taken]);
    expect(next.secret.hands.p2).toHaveLength(3);
    expect(next.public.phase).toBe("turn");
    expect(next.secret.received!.p1).toMatchObject({ card: taken, how: "steal", fromId: "p2" });
    expect(next.secret.lost!.p2).toMatchObject({ card: taken, how: "steal", byId: "p1", seq: next.secret.received!.p1!.seq });
    expect(JSON.stringify(next.public.log)).not.toContain(taken.type);
    expect(allCards(next)).toHaveLength(allCards(state).length);
  });

  it("takes a random card when the time runs out", () => {
    const state = picking();
    const next = advance(state, state.public.deadline!, seeded(4));
    expect(next.public.phase).toBe("turn");
    expect(next.secret.hands.p1).toHaveLength(1);
    expect(next.secret.hands.p2).toHaveLength(3);
    expect(next.public.log).toContainEqual(expect.objectContaining({ kind: "timeout", phase: "pick", playerId: "p1" }));
  });

  it("is skipped when the target spent their last card on a Nope chain", () => {
    let state = combo(rig("original", [["cat-taco", "cat-taco", "nope"], ["nope"]], ["shuffle"]), ["cat-taco", "cat-taco"], { targetId: "p2" });
    state = nope(nope(state, "p2"), "p1");
    const next = expire(state);
    expect(next.public.phase).toBe("turn");
    expect(kinds(next).at(-1)).toBe("no-card");
  });
});
