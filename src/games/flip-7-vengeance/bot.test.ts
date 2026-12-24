import { describe, expect, it } from "vitest";
import { bustChance, playBotTurn, wantsToStay } from "@/games/flip-7-vengeance/bot";
import type { BotStyle, Card, Flip7PublicState, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";
import { createGame, startNextRound, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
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
  function resolve(kind: "STEAL" | "SWAP", rows: Row[]) {
    const base = asBots(createGame(seats));
    const players = base.public.players.map((player, index) => ({ ...player, numberCards: rows[index]?.numbers ?? [], modifiers: rows[index]?.modifiers ?? [], totalScore: rows[index]?.totalScore ?? 0 }));
    let state: Flip7EngineState = { ...base, public: { ...base.public, players, phase: "PENDING_TARGET_PLAYER", pendingAction: { type: kind, actorId: "a", card: { kind: "ACTION", id: "act", action: kind }, step: "PLAYER" } } };
    while (state.public.pendingAction) state = playBotTurn(state)!;
    return state.public.players.map((player) => [...player.numberCards, ...player.modifiers].map((card) => card.id));
  }

  it("hands its own minus modifier to the leader", () => {
    const after = resolve("SWAP", [{ numbers: [num("a3", 3)], modifiers: [minus] }, { numbers: [num("b9", 9)] }, { numbers: [num("c12", 12)], totalScore: 90 }]);
    expect(after[0]).toEqual(["a3", "c12"]);
    expect(after[2]).toEqual(["m"]);
  });

  it("steals a number from another rival before the leader's modifier", () => {
    const after = resolve("STEAL", [{ numbers: [num("a3", 3)] }, { numbers: [num("b9", 9)] }, { modifiers: [minus], totalScore: 90 }]);
    expect(after[0]).toEqual(["a3", "b9"]);
  });

  it("takes a modifier rather than a card that busts it, and when nothing else is there", () => {
    expect(resolve("STEAL", [{ numbers: [num("a9", 9)] }, { numbers: [num("b9", 9)], modifiers: [minus] }])[0]).toEqual(["a9", "m"]);
    expect(resolve("STEAL", [{ numbers: [num("a9", 9)] }, { modifiers: [minus] }])[0]).toEqual(["a9", "m"]);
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
