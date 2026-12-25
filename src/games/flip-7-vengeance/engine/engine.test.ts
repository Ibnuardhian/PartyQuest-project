import { beforeEach, describe, expect, it } from "vitest";
import type { Card } from "@/games/flip-7-vengeance/contract";
import { resetCardIds } from "@/games/flip-7-vengeance/deck";
import { createGame, Flip7RuleError, hit, pickTargetPlayer, stay, startNextRound, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";

beforeEach(() => resetCardIds());

const players = [
  { id: "p1", name: "Ayu" },
  { id: "p2", name: "Budi" },
];

/** Replaces the draw pile with an exact, caller-chosen sequence so tests are deterministic. */
function withDrawPile(state: Flip7EngineState, cards: Card[]): Flip7EngineState {
  return { ...state, drawPile: cards, public: { ...state.public, drawPileCount: cards.length } };
}

const num = (value: number, special: "ZERO" | "UNLUCKY_7" | "LUCKY_13" | null = null): Card => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special });
const numWith = (value: number, special: "ZERO" | "UNLUCKY_7" | "LUCKY_13"): Card => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special });
const modifier = (effect: "-2" | "-4" | "-6" | "-8" | "-10" | "DIV_2"): Card => ({ kind: "MODIFIER", id: `m-${Math.random()}`, effect });

/** STAY needs a number card in the row. */
function withHands(state: Flip7EngineState): Flip7EngineState {
  const hands = state.public.players.map((player, index) => ({ ...player, numberCards: [{ kind: "NUMBER" as const, id: `hand-${index}`, value: index + 1, special: null }] }));
  return { ...state, public: { ...state.public, players: hands } };
}

describe("createGame", () => {
  it("seats every player ACTIVE at 0 total and deals the full 108-card deck into the draw pile", () => {
    const state = createGame(players);
    expect(state.public.players.map((p) => p.status)).toEqual(["ACTIVE", "ACTIVE"]);
    expect(state.public.drawPileCount).toBe(108);
    expect(state.public.phase).toBe("DRAWING");
  });

  it("accepts 2 to 12 players only", () => {
    const seats = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `p${index}`, name: `P${index}` }));
    expect(() => createGame(seats(1))).toThrow();
    expect(createGame(seats(12)).public.players).toHaveLength(12);
    expect(() => createGame(seats(13))).toThrow();
  });
});

describe("hit", () => {
  it("rejects an action from a player who is not on turn", () => {
    const state = createGame(players);
    expect(() => hit(state, "p2")).toThrow(Flip7RuleError);
  });

  it("adds a drawn number card to the player's row and passes the turn", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    state = hit(state, "p1");
    expect(state.public.players[0].numberCards.map((c) => c.id)).toHaveLength(1);
    expect(state.public.currentPlayerIndex).toBe(1);
  });

  it("busts the player on a duplicate number value", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5), num(5)]);
    state = hit(state, "p1");
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1");
    expect(state.public.players[0].status).toBe("BUST");
  });

  it("Unlucky 7 clears the row's other number cards and modifiers without busting", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5), modifier("-2"), numWith(7, "UNLUCKY_7")]);
    state = hit(state, "p1");
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1"); // draws the Modifier: both players are legal targets, so this pauses for a pick.
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    state = pickTargetPlayer(state, "p1", "p1");
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    state = hit(state, "p1");
    const p1 = state.public.players[0];
    expect(p1.status).toBe("ACTIVE");
    expect(p1.numberCards).toHaveLength(1);
    const onlyCard = p1.numberCards[0];
    expect(onlyCard.kind === "NUMBER" && onlyCard.special).toBe("UNLUCKY_7");
    expect(p1.modifiers).toHaveLength(0);
  });

  it("pauses for a player-target pick when a Negative Modifier is drawn and more than one target is legal", () => {
    let state = createGame(players);
    state = withDrawPile(state, [modifier("-4")]);
    state = hit(state, "p1");
    expect(state.public.phase).toBe("PENDING_TARGET_PLAYER");
    expect(state.public.pendingAction?.type).toBe("MODIFIER");
    state = pickTargetPlayer(state, "p1", "p2");
    expect(state.public.players[0].modifiers).toHaveLength(0);
    expect(state.public.players[1].modifiers).toHaveLength(1);
    expect(state.public.phase).toBe("DRAWING");
  });

  it("ends the round and scores it once a player reaches Flip 7", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(1), num(2), num(3), num(4), num(5), num(6), num(8)]);
    for (let i = 0; i < 7; i += 1) {
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
      state = hit(state, "p1");
    }
    expect(state.public.phase).toBe("ROUND_OVER");
    expect(state.public.players[0].roundScore).toBe(44); // 29 + 15
    expect(state.public.players[0].totalScore).toBe(44);
  });

  it("ends the round once every player is STAY or BUST", () => {
    let state = withHands(createGame(players));
    state = stay(state, "p1");
    state = stay(state, "p2");
    expect(state.public.phase).toBe("ROUND_OVER");
  });
});

describe("startNextRound", () => {
  it("resets every row and status but keeps the totals, opening with the previous round's top scorer", () => {
    let state = withHands(createGame(players));
    state = stay(state, "p1");
    state = stay(state, "p2");
    expect(state.public.phase).toBe("ROUND_OVER");
    const next = startNextRound(state);
    expect(next.public.phase).toBe("DRAWING");
    expect(next.public.players.every((p) => p.status === "ACTIVE" && p.numberCards.length === 0)).toBe(true);
    expect(next.public.players.map((p) => p.totalScore)).toEqual(state.public.players.map((p) => p.totalScore));
  });

  it("refuses to start a new round before the current one has ended", () => {
    const state = createGame(players);
    expect(() => startNextRound(state)).toThrow(Flip7RuleError);
  });
});
