/**
 * Flip 7: Vengeance v1 engine: hit/stay, Bust/Flip 7, Negative Modifiers, Standard-mode scoring.
 * Action cards (Just One More, Flip Four, Swap, Steal, Discard) and Brutal Mode are v2 (docs/05).
 * All cards sit face-up on the table (docs/04 §3): there is no secret per-player hand to protect.
 */

import type { Card, Flip7PublicState, Flip7Settings, ModifierEffect, NumberCard, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { DEFAULT_BRUTAL_MODE, DEFAULT_TARGET_SCORE } from "@/games/flip-7-vengeance/contract";
import { buildDeck, drawCard, shuffle } from "@/games/flip-7-vengeance/deck";
import { isFlip7, roundScore, wouldBust } from "@/games/flip-7-vengeance/rules";

export interface Flip7EngineState {
  public: Flip7PublicState;
  drawPile: Card[];
  discardPile: Card[];
}

export class Flip7RuleError extends Error {}

function fail(message: string): never {
  throw new Flip7RuleError(message);
}

function modifierEffects(modifiers: readonly Card[]): ModifierEffect[] {
  return modifiers.map((card) => (card as Extract<Card, { kind: "MODIFIER" }>).effect);
}

function topDiscard(discardPile: readonly Card[]): Card | null {
  return discardPile.length > 0 ? discardPile[discardPile.length - 1] : null;
}

/** Deals a fresh game: shuffles the deck, seats players in the given order, and starts round 1 (first player by seat order; docs/README.md F3 says later rounds start with the previous winner). */
export function createGame(
  players: ReadonlyArray<{ id: string; name: string }>,
  settings: Flip7Settings = { targetScore: DEFAULT_TARGET_SCORE, brutalMode: DEFAULT_BRUTAL_MODE },
  random: () => number = Math.random,
): Flip7EngineState {
  if (players.length < 2 || players.length > 8) fail("Flip 7: Vengeance membutuhkan 2 sampai 8 pemain.");
  const drawPile = shuffle(buildDeck(), random);
  return {
    public: {
      phase: "DRAWING",
      targetScore: settings.targetScore,
      brutalMode: settings.brutalMode,
      players: players.map((player) => ({ id: player.id, name: player.name, status: "ACTIVE", numberCards: [], modifiers: [], roundScore: 0, totalScore: 0 })),
      currentPlayerIndex: 0,
      drawPileCount: drawPile.length,
      discardPileCount: 0,
      topDiscard: null,
      winnerId: null,
      pendingAction: null,
      pendingBrutalFlip7: null,
      justOneMoreTargetId: null,
    },
    drawPile,
    discardPile: [],
  };
}

function requirePlayer(state: Flip7EngineState, playerId: string): { player: PlayerPublicState; index: number } {
  const index = state.public.players.findIndex((candidate) => candidate.id === playerId);
  if (index < 0) fail("Pemain tidak ditemukan.");
  return { player: state.public.players[index], index };
}

function requireTurn(state: Flip7EngineState, playerId: string) {
  if (state.public.phase !== "DRAWING") fail("Ronde belum berjalan.");
  const current = state.public.players[state.public.currentPlayerIndex];
  if (current.id !== playerId) fail("Bukan giliranmu.");
  if (current.status !== "ACTIVE") fail("Kamu sudah tidak aktif ronde ini.");
}

function nextActiveIndex(players: readonly PlayerPublicState[], from: number): number | null {
  for (let step = 1; step <= players.length; step += 1) {
    const index = (from + step) % players.length;
    if (players[index].status === "ACTIVE") return index;
  }
  return null;
}

function roundShouldEnd(players: readonly PlayerPublicState[]): boolean {
  return players.every((player) => player.status !== "ACTIVE") || players.some((player) => isFlip7(player.numberCards as NumberCard[]));
}

/**
 * Scores the finished round, adds it to each player's total, and checks the target score (docs/README.md F2: ties
 * settle by that round's score only). `override` lets `chooseFlip7Bonus` (task 1.4) redirect the Flip 7 bonus from
 * +15 self to -15 on a chosen opponent in Brutal Mode, after the base scores (including the self +15) are computed.
 */
function finishRound(state: Flip7EngineState, override?: (scored: PlayerPublicState[]) => PlayerPublicState[]): Flip7EngineState {
  let scored = state.public.players.map((player) => {
    const score = roundScore(player.numberCards as NumberCard[], modifierEffects(player.modifiers), player.status, state.public.brutalMode);
    return { ...player, roundScore: score, totalScore: player.totalScore + score };
  });
  if (override) scored = override(scored);
  const qualifiers = scored.filter((player) => player.totalScore >= state.public.targetScore);
  let winnerId: string | null = null;
  if (qualifiers.length === 1) winnerId = qualifiers[0].id;
  else if (qualifiers.length > 1) {
    const best = Math.max(...qualifiers.map((player) => player.roundScore));
    const leaders = qualifiers.filter((player) => player.roundScore === best);
    if (leaders.length === 1) winnerId = leaders[0].id;
    // A true tie keeps winnerId null; startNextRound plays the Sudden Death round (docs/README.md F2).
  }
  return { ...state, public: { ...state.public, players: scored, phase: winnerId ? "GAME_OVER" : "ROUND_OVER", winnerId } };
}

function drawOne(state: Flip7EngineState): { card: Card; state: Flip7EngineState } {
  const { card, drawPile, discardPile } = drawCard(state.drawPile, state.discardPile);
  if (!card) fail("Draw Pile dan Discard Pile sama-sama habis.");
  return { card, state: { ...state, drawPile, discardPile } };
}

/** The active player draws one card: HIT. Resolves Bust, Unlucky 7's clear effect, Negative Modifiers, and Flip 7/round-end. */
export function hit(state: Flip7EngineState, playerId: string): Flip7EngineState {
  requireTurn(state, playerId);
  const { player, index } = requirePlayer(state, playerId);
  const drawn = drawOne(state);
  const card = drawn.card;
  let next = drawn.state;
  let updatedPlayer: PlayerPublicState = player;

  if (card.kind === "MODIFIER") {
    // v1 shortcut: Negative Modifiers always self-target. Full targeting (and Action cards) lands in task 1.4.
    updatedPlayer = { ...player, modifiers: [...player.modifiers, card] };
  } else if (card.kind === "ACTION") {
    // v1 shortcut, replaced by task 1.4's pending-target state machine: discard Action cards unresolved for now.
    next = { ...next, discardPile: [...next.discardPile, card] };
  } else if (card.special === "UNLUCKY_7") {
    next = { ...next, discardPile: [...next.discardPile, ...player.numberCards, ...player.modifiers] };
    updatedPlayer = { ...player, numberCards: [card], modifiers: [] };
  } else if (wouldBust(player.numberCards as NumberCard[], card)) {
    next = { ...next, discardPile: [...next.discardPile, card] };
    updatedPlayer = { ...player, status: "BUST" };
  } else {
    updatedPlayer = { ...player, numberCards: [...player.numberCards, card] };
  }

  const players = [...next.public.players];
  players[index] = updatedPlayer;
  next = { ...next, public: { ...next.public, players, drawPileCount: next.drawPile.length, discardPileCount: next.discardPile.length, topDiscard: topDiscard(next.discardPile) } };

  if (roundShouldEnd(players)) return finishRound(next);
  const advance = nextActiveIndex(players, index);
  return { ...next, public: { ...next.public, currentPlayerIndex: advance ?? index } };
}

/** The active player stops drawing this round: STAY. They stay seated (still a valid target for Action cards in v2) but take no more turns. */
export function stay(state: Flip7EngineState, playerId: string): Flip7EngineState {
  requireTurn(state, playerId);
  const { player, index } = requirePlayer(state, playerId);
  const players = [...state.public.players];
  players[index] = { ...player, status: "STAY" };
  const next: Flip7EngineState = { ...state, public: { ...state.public, players } };
  if (roundShouldEnd(players)) return finishRound(next);
  const advance = nextActiveIndex(players, index);
  return { ...next, public: { ...next.public, currentPlayerIndex: advance ?? index } };
}

/** Starts the next round from a `ROUND_OVER` state: resets every player's row, keeps totals, and opens with the previous round's top scorer (docs/README.md F3). */
export function startNextRound(state: Flip7EngineState, random: () => number = Math.random): Flip7EngineState {
  if (state.public.phase !== "ROUND_OVER") fail("Ronde saat ini belum selesai.");
  const topScore = Math.max(...state.public.players.map((player) => player.roundScore));
  const startIndex = state.public.players.findIndex((player) => player.roundScore === topScore);
  const drawPile = shuffle([...state.drawPile, ...state.discardPile, ...state.public.players.flatMap((player) => [...player.numberCards, ...player.modifiers])], random);
  const players = state.public.players.map((player) => ({ ...player, status: "ACTIVE" as const, numberCards: [], modifiers: [], roundScore: 0 }));
  return {
    public: {
      ...state.public,
      phase: "DRAWING",
      players,
      currentPlayerIndex: startIndex < 0 ? 0 : startIndex,
      drawPileCount: drawPile.length,
      discardPileCount: 0,
      topDiscard: null,
      pendingAction: null,
      pendingBrutalFlip7: null,
      justOneMoreTargetId: null,
    },
    drawPile,
    discardPile: [],
  };
}
