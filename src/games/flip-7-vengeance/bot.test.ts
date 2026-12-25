import { describe, expect, it } from "vitest";
import { bustChance, playBotTurn, RETALIATE_CHANCE, retaliationRoll, wantsToStay } from "@/games/flip-7-vengeance/bot";
import type { BotStyle, Card, Flip7PublicState, PendingActionType, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";
import { createGame, pickTargetCard, pickTargetPlayer, restartGame, startNextRound, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { actorOf, botTurnAt, serverTurnAt } from "@/games/flip-7-vengeance/motion";
import { pcg32 } from "@/games/flip-7-vengeance/pcg";

const seats = ["a", "b", "c", "d"].map((id) => ({ id, name: id }));
const asBots = (state: Flip7EngineState): Flip7EngineState => ({ ...state, public: { ...state.public, players: state.public.players.map((player, index) => ({ ...player, bot: true as const, botStyle: (["aman", "greedy", "pemburu"] as const)[index % 3]! })) } });

describe("playBotTurn", () => {
  it("leaves a human's turn alone", () => {
    const state = createGame(seats);
    expect(playBotTurn(state)).toBeNull();
  });

  it("is scheduled for a bot only, never for a person", () => {
    const state = createGame(seats);
    expect(botTurnAt(state.public)).toBeNull();
    const bots = asBots(state);
    expect(serverTurnAt(bots.public)).toBe(botTurnAt(bots.public));
    expect(botTurnAt(bots.public)).not.toBeNull();
  });

  it("finishes whole games on its own, in both modes, without ever stalling", () => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const next = pcg32(BigInt(seed), 3n);
      const random = () => next() / 0x1_0000_0000;
      let state = asBots(createGame(seats, { targetScore: 150, brutalMode: seed % 2 === 0 }, random));
      let turns = 0;
      while (state.public.phase !== "GAME_OVER" && turns < 3000) {
        turns += 1;
        if (state.public.phase === "ROUND_OVER") { state = startNextRound(state); continue; }
        const played = playBotTurn(state);
        expect(played, `seed ${seed}: stuck in ${state.public.phase} for ${actorOf(state.public)?.id}`).not.toBeNull();
        state = played!;
      }
      expect(state.public.phase, `seed ${seed}`).toBe("GAME_OVER");
    }
  }, 60_000);
});

describe("what the bot knows", () => {
  it("decides HIT or STAY the same way whatever order the hidden draw pile is in", () => {
    let compared = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const next = pcg32(BigInt(seed), 5n);
      let state = asBots(createGame(seats, undefined, () => next() / 0x1_0000_0000));
      for (let turn = 0; turn < 200 && state.public.phase !== "GAME_OVER"; turn += 1) {
        if (state.public.phase === "ROUND_OVER") { state = startNextRound(state); continue; }
        if (state.public.phase === "DRAWING") {
          const id = actorOf(state.public)!.id;
          // A STAY is the only drawing-phase move that takes no card.
          const stayed = (from: Flip7EngineState) => playBotTurn(from)!.drawPile.length === from.drawPile.length;
          expect(stayed({ ...state, drawPile: [...state.drawPile].reverse() })).toBe(stayed(state));
          compared += 1;
          expect(id).toBeTruthy();
        }
        state = playBotTurn(state)!;
      }
    }
    expect(compared).toBeGreaterThan(100);
  });
});

describe("bots and modifiers", () => {
  const num = (id: string, value: number): Card => ({ kind: "NUMBER", id, value, special: null });
  const minus: Card = { kind: "MODIFIER", id: "m", effect: "-4" };
  type Row = { numbers?: Card[]; modifiers?: Card[]; totalScore?: number };

  /** Plays the bot "a" from its drawn Steal or Swap until that action is done. */
  function resolve<T = string[][]>(kind: "STEAL" | "SWAP", rows: Row[], read?: (players: PlayerPublicState[]) => T): T {
    const base = asBots(createGame(seats));
    const players = base.public.players.map((player, index) => ({ ...player, numberCards: rows[index]?.numbers ?? [], modifiers: rows[index]?.modifiers ?? [], totalScore: rows[index]?.totalScore ?? 0 }));
    let state: Flip7EngineState = { ...base, public: { ...base.public, players, phase: "PENDING_TARGET_PLAYER", pendingAction: { type: kind, actorId: "a", card: { kind: "ACTION", id: "act", action: kind }, step: "PLAYER" } } };
    while (state.public.pendingAction) state = playBotTurn(state)!;
    if (read) return read(state.public.players);
    return state.public.players.map((player) => [...player.numberCards, ...player.modifiers].map((card) => card.id)) as T;
  }

  /** Who is BUST after the bot's Swap. */
  const bustedBySwap = (rows: Row[]) => resolve("SWAP", rows, (players) => players.filter((player) => player.status === "BUST").map((player) => player.id));

  it("hands its own minus modifier to the leader", () => {
    const after = resolve("SWAP", [{ numbers: [num("a3", 3)], modifiers: [minus] }, { numbers: [num("b9", 9)] }, { numbers: [num("c12", 12)], totalScore: 90 }]);
    expect(after[0]).toEqual(["a3", "c12"]);
    expect(after[2]).toEqual(["m"]);
  });

  it("steals a number from another rival before the leader's modifier", () => {
    const after = resolve("STEAL", [{ numbers: [num("a3", 3)] }, { numbers: [num("b9", 9)] }, { modifiers: [minus], totalScore: 90 }]);
    expect(after[0]).toEqual(["a3", "b9"]);
  });

  it("swaps a duplicate onto a rival to bust it", () => {
    expect(bustedBySwap([{ numbers: [num("a9", 9), num("a3", 3)] }, { numbers: [num("b9", 9), num("b2", 2)] }])).toEqual(["b"]);
  });

  it("busts two rivals with one swap when it can", () => {
    const rows = [{ numbers: [num("a1", 1)] }, { numbers: [num("b5", 5), num("b8", 8)] }, { numbers: [num("c5", 5), num("c8", 8)] }];
    expect(bustedBySwap(rows)).toEqual(["b", "c"]);
  });

  it("does not bust itself to bust a rival", () => {
    // Giving the 3 away for the only rival card would bust the bot; giving the 9 away does not.
    expect(bustedBySwap([{ numbers: [num("a3", 3), num("a9", 9)] }, { numbers: [num("b9", 9)] }])).toEqual([]);
  });

  it("still finishes a swap that can bust nobody", () => {
    const rows = [{ numbers: [num("a3", 3)] }, { numbers: [num("b9", 9)] }];
    expect(resolve("SWAP", rows).slice(0, 2)).toEqual([["b9"], ["a3"]]);
  });

  const special = (id: string, value: number, kind: "ZERO" | "UNLUCKY_7" | "LUCKY_13"): Card => ({ kind: "NUMBER", id, value, special: kind });

  it("never takes The Zero to bust a rival", () => {
    const after = resolve("SWAP", [{ numbers: [num("a9", 9), num("a10", 10), num("a11", 11)] }, { numbers: [num("b9", 9), special("zero", 0, "ZERO")] }]);
    expect(after[0]).not.toContain("zero");
    expect(after[0]).toHaveLength(3);
    // With nothing on the table to lose, the points rule allows it: only The Zero itself says no.
    const poor = resolve("SWAP", [{ numbers: [num("a1", 1)], modifiers: [minus] }, { numbers: [num("b1", 1), special("zero", 0, "ZERO")] }]);
    expect(poor[0]).not.toContain("zero");
  });

  it("never gives up more round points than it takes", () => {
    const after = resolve("SWAP", [{ numbers: [12, 11, 10, 9, 8].map((value) => num(`a${value}`, value)) }, { numbers: [num("b12", 12), special("seven", 7, "UNLUCKY_7")] }]);
    expect(after[0]).not.toContain("seven");
    expect(after[0]).toHaveLength(5);
  });

  it("busts a rival with a third 13", () => {
    expect(bustedBySwap([{ numbers: [num("a13", 13), num("a1", 1)] }, { numbers: [special("lucky", 13, "LUCKY_13"), num("b13", 13), num("b2", 2)] }])).toEqual(["b"]);
  });

  it("knows the second 13 beside Lucky 13 does not bust", () => {
    const rows = [{ numbers: [num("a13", 13), num("a5", 5)] }, { numbers: [special("lucky", 13, "LUCKY_13"), num("b2", 2)], totalScore: 90 }, { numbers: [num("c5", 5), num("c4", 4)] }];
    expect(bustedBySwap(rows)).toEqual(["c"]);
  });

  it("does not hand a rival Flip 7 by trading its modifier for a number", () => {
    const rows = [{}, { numbers: [1, 2, 3, 4, 5, 6].map((value) => num(`b${value}`, value)), modifiers: [minus] }, { numbers: [num("c9", 9)], totalScore: 90 }];
    expect(resolve("SWAP", rows)[1]).toContain("m");
  });

  it.each(["JUST_ONE_MORE", "FLIP_FOUR"] as const)("aims a Swap drawn under %s the same way", (kind) => {
    const base = asBots(createGame(seats));
    const rows = [[num("a9", 9), num("a3", 3)], [num("b9", 9), num("b2", 2)]];
    const players = base.public.players.map((player, index) => ({ ...player, numberCards: rows[index] ?? [] }));
    const drawPile: Card[] = [{ kind: "ACTION", id: "swap", action: "SWAP" }, num("d1", 1), num("d4", 4), num("d6", 6), num("d8", 8)];
    let state: Flip7EngineState = { ...base, drawPile, public: { ...base.public, players, phase: "PENDING_TARGET_PLAYER", pendingAction: { type: kind, actorId: "a", card: { kind: "ACTION", id: "act", action: kind }, step: "PLAYER" } } };
    state = pickTargetPlayer(state, "a", "a");
    expect(state.public.pendingAction?.type).toBe("SWAP");
    while (state.public.pendingAction) state = playBotTurn(state)!;
    expect(state.public.players.filter((player) => player.status === "BUST").map((player) => player.id)).toEqual(["b"]);
  });

  it("takes a modifier rather than a card that busts it, and when nothing else is there", () => {
    expect(resolve("STEAL", [{ numbers: [num("a9", 9)] }, { numbers: [num("b9", 9)], modifiers: [minus] }])[0]).toEqual(["a9", "m"]);
    expect(resolve("STEAL", [{ numbers: [num("a9", 9)] }, { modifiers: [minus] }])[0]).toEqual(["a9", "m"]);
  });
});

describe("bot retaliation", () => {
  const num = (id: string, value: number): Card => ({ kind: "NUMBER", id, value, special: null });
  const minus = (id: string): Card => ({ kind: "MODIFIER", id, effect: "-4" });
  type Row = Partial<PlayerPublicState>;

  /** Bot "a" holds a pending action of `type`; its card id is chosen so the retaliation roll passes or fails. */
  function pending(type: PendingActionType, rows: Row[], passes = true): Flip7EngineState {
    const base = asBots(createGame(seats));
    const players = base.public.players.map((player, index) => ({ ...player, ...rows[index] }));
    for (let i = 0; ; i += 1) {
      const card: Card = type === "MODIFIER" ? minus(`x${i}`) : { kind: "ACTION", id: `x${i}`, action: type };
      const state: Flip7EngineState = { ...base, public: { ...base.public, players, phase: "PENDING_TARGET_PLAYER", pendingAction: { type, actorId: "a", card, step: "PLAYER" } } };
      if ((retaliationRoll(state.public, "a") < RETALIATE_CHANCE) === passes) return state;
    }
  }
  const finish = (from: Flip7EngineState) => {
    let state = from;
    while (state.public.pendingAction) state = playBotTurn(state)!;
    return state.public.players;
  };
  // "b" attacked the bot; "c" leads.
  const table = (b: Row = {}): Row[] => [{ lastAttackerId: "b", numberCards: [num("a1", 1)] }, { numberCards: [num("b5", 5)], ...b }, { numberCards: [num("c9", 9)], totalScore: 90 }];
  const hit = (players: PlayerPublicState[]) => players.filter((player) => player.modifiers.length > 0).map((player) => player.id);

  it("hits back at its attacker instead of the leader, then forgets", () => {
    const after = finish(pending("MODIFIER", table()));
    expect(hit(after)).toEqual(["b"]);
    expect(after[0]!.lastAttackerId).toBeUndefined();
  });

  it("follows the leader when the roll fails, and keeps the grudge", () => {
    const after = finish(pending("MODIFIER", table(), false));
    expect(hit(after)).toEqual(["c"]);
    expect(after[0]!.lastAttackerId).toBe("b");
  });

  it("leaves a BUST attacker alone", () => {
    expect(hit(finish(pending("MODIFIER", table({ status: "BUST" }))))).toEqual(["c"]);
  });

  it("remembers only the newest attacker, never itself", () => {
    const attacked = (actorId: string, from: Flip7EngineState) =>
      pickTargetPlayer({ ...from, public: { ...from.public, phase: "PENDING_TARGET_PLAYER", pendingAction: { type: "MODIFIER", actorId, card: minus(`by-${actorId}`), step: "PLAYER" } } }, actorId, "a");
    let state = attacked("b", asBots(createGame(seats)));
    expect(state.public.players[0]!.lastAttackerId).toBe("b");
    state = attacked("c", state);
    expect(state.public.players[0]!.lastAttackerId).toBe("c");
    state = attacked("a", state);
    expect(state.public.players[0]!.lastAttackerId).toBe("c");
    expect(startNextRound({ ...state, public: { ...state.public, phase: "ROUND_OVER" } }).public.players[0]!.lastAttackerId).toBe("c");
    expect(restartGame(state).public.players[0]!.lastAttackerId).toBeUndefined();
  });

  it("remembers who swapped a modifier onto it", () => {
    let state = pending("SWAP", [{ numberCards: [num("a1", 1)] }, { modifiers: [minus("m")] }]);
    state = { ...state, public: { ...state.public, pendingAction: { ...state.public.pendingAction!, actorId: "c" } } };
    state = pickTargetCard(pickTargetPlayer(state, "c", "a"), "c", "a", "a1");
    state = pickTargetCard(pickTargetPlayer(state, "c", "b"), "c", "b", "m");
    expect(state.public.players[0]!.lastAttackerId).toBe("c");
  });

  it("steals from its attacker before the leader, but not when that would cost the bot", () => {
    const after = finish(pending("STEAL", table()));
    expect(after[1]!.numberCards).toEqual([]);
    expect(after[0]!.lastAttackerId).toBeUndefined();
    const zero: Card = { kind: "NUMBER", id: "zero", value: 0, special: "ZERO" };
    for (const cards of [[zero], [num("b1", 1)]]) {
      const kept = finish(pending("STEAL", table({ numberCards: cards })));
      expect(kept[1]!.numberCards).toEqual(cards);
      expect(kept[2]!.numberCards).toEqual([]);
    }
  });

  it.each([
    ["without a grudge", undefined],
    ["against its attacker", "b"],
  ])("does not steal an Unlucky 7 that would clear its row, %s", (_, lastAttackerId) => {
    const seven: Card = { kind: "NUMBER", id: "seven", value: 7, special: "UNLUCKY_7" };
    const mine = [12, 11, 10, 9].map((value) => num(`a${value}`, value));
    const steal = (b: Row, c: Row) => finish(pending("STEAL", [{ lastAttackerId, numberCards: mine }, b, c]))[0]!;
    const c = { numberCards: [num("c1", 1)] };
    expect(steal({ numberCards: [seven, num("b2", 2)] }, c).numberCards.map((card) => card.id)).toEqual(["a12", "a11", "a10", "a9", "b2"]);
    // The attacker's only card is the harmful one.
    expect(steal({ numberCards: [seven] }, c).numberCards.map((card) => card.id)).toEqual(["a12", "a11", "a10", "a9", "c1"]);
    // Every offer costs points: the minus modifier costs far less than the row.
    expect(steal({ numberCards: [seven], totalScore: 90 }, { modifiers: [minus("m")] }).modifiers.map((card) => card.id)).toEqual(["m"]);
  });

  it.each([
    ["on the same rival", undefined, true],
    ["on another rival", undefined, false],
    ["over a grudge", "b", false],
  ])("steals the card that completes Flip 7 before an Unlucky 7, %s", (_, lastAttackerId, together) => {
    const seven: Card = { kind: "NUMBER", id: "seven", value: 7, special: "UNLUCKY_7" };
    const zero: Card = { kind: "NUMBER", id: "zero", value: 0, special: "ZERO" };
    const mine = [zero, ...[1, 2, 3, 4, 5].map((value) => num(`a${value}`, value))];
    const rows: Row[] = [{ lastAttackerId, numberCards: mine }, { numberCards: together ? [seven, num("b12", 12)] : [seven], totalScore: 90 }, { numberCards: together ? [] : [num("c12", 12)] }];
    const after = finish(pending("STEAL", rows));
    expect(after[0]!.numberCards).toHaveLength(7);
    expect(after[1]!.numberCards).toEqual([seven]);
  });

  it("takes The Zero when it completes Flip 7", () => {
    const zero: Card = { kind: "NUMBER", id: "zero", value: 0, special: "ZERO" };
    const mine = [1, 2, 3, 4, 5, 6].map((value) => num(`a${value}`, value));
    const after = finish(pending("STEAL", [{ numberCards: mine }, { numberCards: [zero] }, { modifiers: [{ kind: "MODIFIER", id: "m", effect: "-2" }] }]));
    expect(after[0]!.numberCards).toHaveLength(7);
    expect(after[1]!.numberCards).toEqual([]);
  });

  it("takes an Unlucky 7 when what it clears only costs points", () => {
    const seven: Card = { kind: "NUMBER", id: "seven", value: 7, special: "UNLUCKY_7" };
    for (const cleared of [{ modifiers: [{ kind: "MODIFIER", id: "m", effect: "-10" } as const] }, { numberCards: [{ kind: "NUMBER", id: "zero", value: 0, special: "ZERO" } as const] }]) {
      const after = finish(pending("STEAL", [cleared, { numberCards: [seven, num("b12", 12)] }]));
      expect(after[0]!.numberCards).toEqual([seven]);
      expect(after[0]!.modifiers).toEqual([]);
    }
  });

  it("does not help the leader by discarding its minus modifier", () => {
    const leader = { modifiers: [minus("m")], totalScore: 90 };
    const discard = (mine: Row, other: Row) => finish(pending("DISCARD", [mine, leader, other]));
    const own = { numberCards: [num("a1", 1)] };
    // Another rival has a card that scores.
    const onRival = discard(own, { numberCards: [num("c9", 9)] });
    expect(onRival[1]!.modifiers).toHaveLength(1);
    expect(onRival[2]!.numberCards).toEqual([]);
    // No rival scores: the bot sheds its own minus modifier.
    const onSelf = discard({ modifiers: [minus("a")] }, {});
    expect(onSelf[0]!.modifiers).toEqual([]);
    expect(onSelf[1]!.modifiers).toHaveLength(1);
    // Nothing else to pick but its own points: helping the leader costs less.
    const forced = discard(own, {});
    expect(forced[0]!.numberCards).toHaveLength(1);
    expect(forced[1]!.modifiers).toEqual([]);
  });

  it("aims a Swap at its attacker through every step", () => {
    const rows: Row[] = [{ lastAttackerId: "b", numberCards: [num("a5", 5), num("a9", 9)] }, { numberCards: [num("b5", 5), num("b1", 1)] }, { numberCards: [num("c9", 9), num("c2", 2)], totalScore: 90 }];
    const busted = (players: PlayerPublicState[]) => players.filter((player) => player.status === "BUST").map((player) => player.id);
    let state = pending("SWAP", rows);
    while (state.public.pendingAction!.step !== "SECOND_CARD") {
      state = playBotTurn(state)!;
      expect(state.public.players[0]!.lastAttackerId).toBe("b");
    }
    const after = finish(state);
    expect(busted(after)).toEqual(["b"]);
    expect(after[0]!.lastAttackerId).toBeUndefined();
    expect(busted(finish(pending("SWAP", rows, false)))).toEqual(["c"]);
  });

  it("does not bust itself to get even", () => {
    const after = finish(pending("SWAP", [{ lastAttackerId: "b", numberCards: [num("a3", 3), num("a9", 9)] }, { numberCards: [num("b9", 9)] }]));
    expect(after[0]!.status).toBe("ACTIVE");
  });
});

describe("bot styles", () => {
  const num = (value: number): Card => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special: null });
  const table = (style: BotStyle, cards: Card[], rivals: Partial<PlayerPublicState> = {}): { pub: Flip7PublicState; bot: PlayerPublicState } => {
    const base = createGame(seats).public;
    const players = base.players.map((player, index) => (index === 0 ? { ...player, bot: true as const, botStyle: style, numberCards: cards } : { ...player, ...rivals }));
    return { pub: { ...base, players }, bot: players[0]! };
  };
  const stays = (style: BotStyle, cards: Card[], rivals?: Partial<PlayerPublicState>) => { const { pub, bot } = table(style, cards, rivals); return wantsToStay(pub, bot); };

  it("counts the bust chance from what is face up only", () => {
    const { pub, bot } = table("aman", [num(12), num(11)]);
    // 11 of the 12 Twelves and 10 of the 11 Elevens are still unseen, among 106 cards.
    expect(bustChance(pub, bot)).toBeCloseTo(21 / 106, 5);
  });

  it("banks early when careful and pushes on when greedy or hunting Flip 7", () => {
    const risky = [num(12), num(10), num(6)];
    expect(stays("aman", risky)).toBe(true);
    expect(stays("greedy", risky)).toBe(false);
    expect(stays("pemburu", risky)).toBe(false);
  });

  it("does not settle just because the rivals busted", () => {
    const row = [num(12), num(10), num(6)];
    expect(stays("aman", row)).toBe(true);
    expect(stays("aman", row, { status: "BUST" })).toBe(false);
  });

  it("always banks a row that wins the game", () => {
    const { pub, bot } = table("pemburu", [num(4), num(6)]);
    expect(wantsToStay({ ...pub, targetScore: 150 }, { ...bot, totalScore: 148 })).toBe(true);
  });

  it("gives bots at one table different styles", () => {
    const members = ["human", "r1", "r2", "r3"].map((userId) => ({ userId, displayName: userId, isBot: userId !== "human" }));
    const round = flip7VengeanceOnline.createRound(members, flip7VengeanceOnline.defaultSettings!());
    const styles = (round.publicState as unknown as Flip7PublicState).players.map((player) => player.botStyle).filter(Boolean);
    expect([...styles].sort()).toEqual(["aman", "greedy", "pemburu"]);
  });
});
