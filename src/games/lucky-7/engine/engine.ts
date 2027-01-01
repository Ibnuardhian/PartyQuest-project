/**
 * Lucky 7 engine, full Phase 1 scope: hit/stay, Bust/Lucky 7, Negative Modifiers, the five Action
 * cards (Just One More, Flip Four, Swap, Steal, Discard), the Flip Four deferred FIFO queue, and Standard/Brutal
 * scoring (docs/02, docs/04, docs/05 §Fase 1 penuh). All cards sit face-up on the table (docs/04 §3): there is
 * no secret per-player hand to protect, so every function below operates on (and returns) public state only.
 *
 * Turn bookkeeping: `public.currentPlayerIndex` always names whichever player's own `hit()` started the round's
 * current "episode" (their normal turn). It stays pinned to that player through any Negative Modifier/Action
 * resolution — including nested ones from Just One More or a Flip Four deferred queue — and only moves on to the
 * next active player once the whole episode fully resolves back to `DRAWING` (`finalizeTurn`).
 */

import type {
  Card,
  CardMove,
  DeferredQueueItem,
  Lucky7PublicState,
  Lucky7Settings,
  LastAction,
  LastActionKind,
  ModifierCard,
  ModifierEffect,
  NumberCard,
  PendingAction,
  PendingActionType,
  PlayerPublicState,
} from "@/games/lucky-7/contract";
import { DEFAULT_BRUTAL_MODE, DEFAULT_TARGET_SCORE, MAX_PLAYERS, MIN_PLAYERS } from "@/games/lucky-7/contract";
import { buildDeck, drawCard, shuffle } from "@/games/lucky-7/deck";
import { LUCKY_7_BONUS, canStay, isLucky7, roundScore, rowCards, validActionTargets, validModifierTargets, wouldBust } from "@/games/lucky-7/rules";

export interface Lucky7EngineState {
  public: Lucky7PublicState;
  drawPile: Card[];
  discardPile: Card[];
}

export class Lucky7RuleError extends Error {}

function fail(message: string): never {
  throw new Lucky7RuleError(message);
}

/** How many operations the public card log keeps: enough for a screen that missed one or two. */
const EVENT_LOG_SIZE = 4;

/** Opens the public log entry for one operation; `recordMove` appends to it. */
function openEvent(state: Lucky7EngineState): Lucky7EngineState {
  const events = state.public.events ?? [];
  const event = { seq: (events.at(-1)?.seq ?? 0) + 1, startAt: null, moves: [] };
  return { ...state, public: { ...state.public, events: [...events.slice(1 - EVENT_LOG_SIZE), event] } };
}

function recordMove(state: Lucky7EngineState, move: CardMove): Lucky7EngineState {
  const events = state.public.events ?? [];
  const current = events.at(-1);
  if (!current) return state;
  return { ...state, public: { ...state.public, events: [...events.slice(0, -1), { ...current, moves: [...current.moves, move] }] } };
}

/** Logs several cards leaving one row for the discard pile together. */
function recordDiscards(state: Lucky7EngineState, cards: readonly Card[], from: string): Lucky7EngineState {
  return cards.reduce((next, card, index) => recordMove(next, { card, from, to: "discard", ...(index > 0 ? { together: true as const } : {}) }), state);
}

function modifierEffects(modifiers: readonly Card[]): ModifierEffect[] {
  return modifiers.map((card) => (card as Extract<Card, { kind: "MODIFIER" }>).effect);
}

function topDiscard(discardPile: readonly Card[]): Card | null {
  return discardPile.length > 0 ? discardPile[discardPile.length - 1] : null;
}

/**
 * The first round starts in a random seat order, not lobby order (docs/02 §4 [F3], AGENTS.md's platform-wide
 * "fresh random order" convention, same as Nine Lives' `randomSeatOrder`). The adapter's `createRound` applies
 * this before `createGame`; `createGame` itself always seats players in the order it's given, so engine tests
 * stay deterministic.
 */
export function randomSeatOrder<T>(players: readonly T[], random?: () => number): T[] {
  return shuffle(players, random);
}

/** Deals a fresh game: shuffles the deck, seats players in the given order (round 1's random order is `randomSeatOrder`'s job, applied by the caller), and starts round 1 (first player by seat order; docs/README.md F3 says later rounds start with the previous winner). */
export function createGame(
  players: ReadonlyArray<{ id: string; name: string }>,
  settings: Lucky7Settings = { targetScore: DEFAULT_TARGET_SCORE, brutalMode: DEFAULT_BRUTAL_MODE },
  random?: () => number,
): Lucky7EngineState {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) fail(`Lucky 7 membutuhkan ${MIN_PLAYERS} sampai ${MAX_PLAYERS} pemain.`);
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
      suddenDeathContenderIds: null,
      pendingAction: null,
      pendingBrutalLucky7: null,
      justOneMoreTargetIds: [],
      deferredQueue: [],
      lastAction: null,
      actorSince: null,
      events: [],
    },
    drawPile,
    discardPile: [],
  };
}

/** Records the latest resolved event for the Last Action Banner (docs/05 task 2.1). */
function bumpLastAction(
  state: Lucky7EngineState,
  kind: LastActionKind,
  byPlayerId: string,
  targetPlayerId: string | null = null,
  card: Card | null = null,
  secondTargetPlayerId: string | null = null,
): Lucky7EngineState {
  const action: LastAction = { seq: (state.public.lastAction?.seq ?? 0) + 1, kind, byPlayerId, targetPlayerId, secondTargetPlayerId, card };
  return { ...state, public: { ...state.public, lastAction: action } };
}

function requirePlayer(state: Lucky7EngineState, playerId: string): { player: PlayerPublicState; index: number } {
  const index = state.public.players.findIndex((candidate) => candidate.id === playerId);
  if (index < 0) fail("Pemain tidak ditemukan.");
  return { player: state.public.players[index], index };
}

function requireTurn(state: Lucky7EngineState, playerId: string) {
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
  return players.every((player) => player.status !== "ACTIVE") || players.some((player) => isLucky7(player.numberCards as NumberCard[]));
}

/**
 * Scores the finished round, adds it to each player's total, and decides the winner (docs/02 §3: the highest
 * TOTAL score wins among everyone who reached the target this round; a true tie plays a Sudden Death decider,
 * docs/README.md F2, where only the tied contenders' round score for that one decider round counts). `override`
 * lets `chooseLucky7Bonus` redirect the Lucky 7 bonus from +15 self to -15 on a chosen opponent in Brutal Mode,
 * after the base scores (including the self +15) are computed.
 */
function finishRound(state: Lucky7EngineState, override?: (scored: PlayerPublicState[]) => PlayerPublicState[]): Lucky7EngineState {
  let scored = state.public.players.map((player) => {
    const score = roundScore(player.numberCards as NumberCard[], modifierEffects(player.modifiers), player.status, state.public.brutalMode);
    return { ...player, roundScore: score, totalScore: player.totalScore + score };
  });
  if (override) scored = override(scored);

  let winnerId: string | null = null;
  let nextContenderIds: string[] | null = null;
  const contenderIds = state.public.suddenDeathContenderIds;
  if (contenderIds) {
    // Sudden Death decider: everyone still plays the round normally, but only the recorded contenders are
    // eligible, and only this round's own score decides among them (docs/README.md F2), regardless of anyone
    // else's total score this round.
    const contenders = scored.filter((player) => contenderIds.includes(player.id));
    const best = Math.max(...contenders.map((player) => player.roundScore));
    const leaders = contenders.filter((player) => player.roundScore === best);
    if (leaders.length === 1) winnerId = leaders[0].id;
    else nextContenderIds = leaders.map((player) => player.id); // still tied: another decider round among just them.
  } else {
    const qualifiers = scored.filter((player) => player.totalScore >= state.public.targetScore);
    if (qualifiers.length === 1) winnerId = qualifiers[0].id;
    else if (qualifiers.length > 1) {
      const best = Math.max(...qualifiers.map((player) => player.totalScore));
      const leaders = qualifiers.filter((player) => player.totalScore === best);
      if (leaders.length === 1) winnerId = leaders[0].id;
      else nextContenderIds = leaders.map((player) => player.id); // a true tie at the target: Sudden Death.
    }
  }
  return {
    ...state,
    public: {
      ...state.public,
      players: scored,
      phase: winnerId ? "GAME_OVER" : "ROUND_OVER",
      winnerId,
      suddenDeathContenderIds: nextContenderIds,
      pendingAction: null,
      pendingBrutalLucky7: null,
      justOneMoreTargetIds: [],
      deferredQueue: [],
    },
  };
}

function syncPileCounts(state: Lucky7EngineState): Lucky7EngineState {
  return { ...state, public: { ...state.public, drawPileCount: state.drawPile.length, discardPileCount: state.discardPile.length, topDiscard: topDiscard(state.discardPile) } };
}

/** Draws one card, auto-reshuffling the discard pile into the draw pile first if needed (docs/02 §1 footer, [F4]). Keeps `drawPileCount`/`discardPileCount`/`topDiscard` in sync immediately, since a reshuffle changes both piles even when nothing else does. */
function drawOne(state: Lucky7EngineState): { card: Card; state: Lucky7EngineState } {
  const { card, drawPile, discardPile } = drawCard(state.drawPile, state.discardPile);
  if (!card) fail("Draw Pile dan Discard Pile sama-sama habis.");
  return { card, state: syncPileCounts({ ...state, drawPile, discardPile }) };
}

type NumberDrawOutcome = "BUST" | "UNLUCKY7" | "ZERO" | "NORMAL";

/**
 * Gives a NUMBER card coming from `from` to `recipientIndex`'s row and logs the move: handles Bust, Unlucky 7's clear effect, and The Zero, the same
 * way regardless of whether the card came from the recipient's own HIT, a Just One More/Flip Four forced draw,
 * or a Steal/Swap transfer (docs/02 §2.3: Steal/Swap bust the same way a normal duplicate draw would).
 */
function applyNumberDraw(state: Lucky7EngineState, recipientIndex: number, card: NumberCard, from: string, together = false): { state: Lucky7EngineState; outcome: NumberDrawOutcome } {
  const player = state.public.players[recipientIndex];
  let next = state;
  let updatedPlayer: PlayerPublicState;
  let outcome: NumberDrawOutcome;
  if (card.special === "UNLUCKY_7") {
    next = { ...next, discardPile: [...next.discardPile, ...player.numberCards, ...player.modifiers] };
    updatedPlayer = { ...player, numberCards: [card], modifiers: [] };
    outcome = "UNLUCKY7";
  } else if (wouldBust(player.numberCards as NumberCard[], card)) {
    next = { ...next, discardPile: [...next.discardPile, card] };
    updatedPlayer = { ...player, status: "BUST" };
    outcome = "BUST";
  } else {
    updatedPlayer = { ...player, numberCards: [...player.numberCards, card] };
    outcome = card.special === "ZERO" ? "ZERO" : "NORMAL";
  }
  const players = [...next.public.players];
  players[recipientIndex] = updatedPlayer;
  next = { ...next, public: { ...next.public, players, discardPileCount: next.discardPile.length, topDiscard: topDiscard(next.discardPile) } };
  next = recordMove(next, { card, from, to: player.id, ...(outcome === "BUST" ? { bust: true as const } : {}), ...(together ? { together: true as const } : {}) });
  if (outcome === "UNLUCKY7") next = recordDiscards(next, [...player.numberCards, ...player.modifiers], player.id);
  return { state: next, outcome };
}

/** Takes one card, number or modifier, out of a row. The caller says where it goes. */
function takeCard(state: Lucky7EngineState, playerId: string, cardId: string, missing: string): { state: Lucky7EngineState; card: NumberCard | ModifierCard } {
  const { player, index } = requirePlayer(state, playerId);
  const card = rowCards(player).find((candidate) => candidate.id === cardId) as NumberCard | ModifierCard | undefined;
  if (!card) fail(missing);
  const players = [...state.public.players];
  players[index] = { ...player, numberCards: player.numberCards.filter((candidate) => candidate.id !== cardId), modifiers: player.modifiers.filter((candidate) => candidate.id !== cardId) };
  return { state: { ...state, public: { ...state.public, players } }, card };
}

/** Hands a stolen or swapped card to a row: a number follows the draw rules, a modifier just attaches (it cannot bust). */
function receiveCard(state: Lucky7EngineState, recipientIndex: number, card: NumberCard | ModifierCard, from: string, together = false): Lucky7EngineState {
  if (card.kind === "NUMBER") return applyNumberDraw(state, recipientIndex, card, from, together).state;
  const player = state.public.players[recipientIndex]!;
  const players = [...state.public.players];
  players[recipientIndex] = { ...player, modifiers: [...player.modifiers, card] };
  return recordMove({ ...state, public: { ...state.public, players } }, { card, from, to: player.id, ...(together ? { together: true as const } : {}) });
}

/** Ends the current pending-action episode: applies every still-pending Just One More forced-STAY (unless exempt), then resumes the main turn or ends the round. */
function finishPendingChain(state: Lucky7EngineState): Lucky7EngineState {
  let working = state;
  for (const targetId of working.public.justOneMoreTargetIds) {
    const { player, index } = requirePlayer(working, targetId);
    const exempt = player.status === "BUST" || isLucky7(player.numberCards as NumberCard[]);
    if (!exempt) {
      const players = [...working.public.players];
      players[index] = { ...player, status: "STAY" };
      working = { ...working, public: { ...working.public, players } };
    }
  }
  working = { ...working, public: { ...working.public, justOneMoreTargetIds: [] } };
  return finalizeTurn(working);
}

/** Resumes `DRAWING` from the pinned `currentPlayerIndex`, or ends the round: Lucky 7 in Brutal Mode first pauses for the +15/-15 choice. */
function finalizeTurn(state: Lucky7EngineState): Lucky7EngineState {
  const players = state.public.players;
  const lucky7Player = players.find((player) => isLucky7(player.numberCards as NumberCard[]));
  if (lucky7Player && state.public.brutalMode) {
    return { ...state, public: { ...state.public, phase: "PENDING_BRUTAL_LUCKY7_CHOICE", pendingAction: null, pendingBrutalLucky7: { playerId: lucky7Player.id } } };
  }
  if (roundShouldEnd(players)) return finishRound(state);
  const advance = nextActiveIndex(players, state.public.currentPlayerIndex);
  return { ...state, public: { ...state.public, phase: "DRAWING", pendingAction: null, currentPlayerIndex: advance ?? state.public.currentPlayerIndex } };
}

/**
 * Pops the next deferred Flip Four card (if any) and begins resolving it; otherwise the episode is done.
 * If the round should already end (a Lucky 7, or everyone's STAY/BUST) — e.g. a queued Steal/Swap just pushed
 * someone to 7 cards — stop draining the backlog instead of resolving more Action cards against a round
 * that's already over ("Ronde berakhir seketika" applies here too, docs/02 §2.2.4); any cards still queued
 * are cancelled unresolved, same as mid-Flip-Four's own cancellation, so the deck stays at 108 cards.
 */
function advanceDeferredOrFinish(state: Lucky7EngineState): Lucky7EngineState {
  if (roundShouldEnd(state.public.players)) {
    let working = state;
    working.public.deferredQueue.forEach((item, index) => {
      working = recordMove(discardUnresolved(working, item.card), { card: item.card, from: item.actorId, to: "discard", ...(index > 0 ? { together: true as const } : {}) });
    });
    return finishPendingChain({ ...working, public: { ...working.public, deferredQueue: [], pendingAction: null } });
  }
  const [head, ...rest] = state.public.deferredQueue;
  if (!head) return finishPendingChain({ ...state, public: { ...state.public, pendingAction: null } });
  const withoutHead: Lucky7EngineState = { ...state, public: { ...state.public, deferredQueue: rest, pendingAction: null } };
  // Whoever busted after queueing this card no longer plays it (docs/source/TASKS.md).
  if (state.public.players.some((player) => player.id === head.actorId && player.status === "BUST")) {
    return advanceDeferredOrFinish(recordMove(discardUnresolved(withoutHead, head.card), { card: head.card, from: head.actorId, to: "discard" }));
  }
  return beginAction(withoutHead, head.actorId, head.card);
}

function discardUnresolved(state: Lucky7EngineState, card: Card): Lucky7EngineState {
  const next: Lucky7EngineState = { ...state, discardPile: [...state.discardPile, card] };
  return { ...next, public: { ...next.public, discardPileCount: next.discardPile.length, topDiscard: topDiscard(next.discardPile) } };
}

/** Starts (or auto-resolves, if there is only one legal target) resolving a just-drawn Negative Modifier or Action card. */
function beginAction(state: Lucky7EngineState, actorId: string, card: Card): Lucky7EngineState {
  const type: PendingActionType = card.kind === "MODIFIER" ? "MODIFIER" : (card as Extract<Card, { kind: "ACTION" }>).action;
  const targets = type === "MODIFIER" ? validModifierTargets(state.public.players, state.public.brutalMode) : validActionTargets(state.public.players, type, actorId);
  // No legal target at all, or not enough distinct players for Swap: discard the card unresolved (undocumented
  // PRD corner case, only possible with very few surviving players) and move on to the rest of the episode.
  if (targets.length === 0 || (type === "SWAP" && targets.length < 2)) {
    return advanceDeferredOrFinish(recordMove(discardUnresolved(state, card), { card, from: actorId, to: "discard" }));
  }
  const pending: PendingAction = { type, actorId, card, step: "PLAYER" };
  if (targets.length === 1 && type !== "SWAP") return resolvePlayerPick(state, pending, targets[0]);
  return { ...state, public: { ...state.public, phase: "PENDING_TARGET_PLAYER", pendingAction: pending } };
}

/** A bot remembers who last put a Negative Modifier on it. Nothing in the rules reads this. */
function noteAttack(state: Lucky7EngineState, attackerId: string, targetId: string, card: Card): Lucky7EngineState {
  if (card.kind !== "MODIFIER" || attackerId === targetId) return state;
  const players = state.public.players.map((player) => (player.id === targetId && player.bot ? { ...player, lastAttackerId: attackerId } : player));
  return { ...state, public: { ...state.public, players } };
}

/** Resolves (or advances) a pending action once a player target has been chosen, whether picked by a real intent or auto-picked by `beginAction`. */
function resolvePlayerPick(state: Lucky7EngineState, pending: PendingAction, targetPlayerId: string): Lucky7EngineState {
  const { type, card } = pending;
  if (type === "MODIFIER") {
    const { player, index } = requirePlayer(state, targetPlayerId);
    const players = [...state.public.players];
    players[index] = { ...player, modifiers: [...player.modifiers, card] };
    const placed = recordMove({ ...state, public: { ...state.public, players, pendingAction: null } }, { card, from: pending.actorId, to: targetPlayerId });
    const marked = bumpLastAction(placed, "MODIFIER", pending.actorId, targetPlayerId, card);
    return advanceDeferredOrFinish(noteAttack(marked, pending.actorId, targetPlayerId, card));
  }
  if (type === "JUST_ONE_MORE") return resolveJustOneMore(state, pending.actorId, targetPlayerId, card);
  if (type === "FLIP_FOUR") return resolveFlipFour(state, pending.actorId, targetPlayerId, card);
  if (type === "STEAL" || type === "DISCARD") {
    return { ...state, public: { ...state.public, phase: "PENDING_TARGET_CARD", pendingAction: { ...pending, step: "CARD", firstPlayerId: targetPlayerId } } };
  }
  // SWAP: first player picked -> ask for their card; second player picked -> ask for their card.
  if (pending.step === "PLAYER") {
    return { ...state, public: { ...state.public, phase: "PENDING_TARGET_CARD", pendingAction: { ...pending, step: "CARD", firstPlayerId: targetPlayerId } } };
  }
  if (targetPlayerId === pending.firstPlayerId) fail("Pilih pemain kedua yang berbeda untuk Swap.");
  return { ...state, public: { ...state.public, phase: "PENDING_TARGET_CARD", pendingAction: { ...pending, step: "SECOND_CARD", secondPlayerId: targetPlayerId } } };
}

/** Resolves a pending action once a specific card has been chosen from the relevant player's row. */
function resolveCardPick(state: Lucky7EngineState, pending: PendingAction, cardId: string): Lucky7EngineState {
  const { type } = pending;
  if (type === "STEAL") {
    const fromId = pending.firstPlayerId as string;
    const taken = takeCard(state, fromId, cardId, "Kartu curian tidak ditemukan.");
    const { index: actorIndex } = requirePlayer(state, pending.actorId);
    const received = receiveCard(discardUnresolved(taken.state, pending.card), actorIndex, taken.card, fromId);
    const next = recordMove(received, { card: pending.card, from: pending.actorId, to: "discard", together: true });
    const marked = bumpLastAction(next, "STEAL", pending.actorId, fromId, taken.card);
    return advanceDeferredOrFinish({ ...marked, public: { ...marked.public, pendingAction: null } });
  }
  if (type === "DISCARD") {
    const fromId = pending.firstPlayerId as string;
    const taken = takeCard(state, fromId, cardId, "Kartu yang dibuang tidak ditemukan.");
    const thrown = recordDiscards(discardUnresolved(discardUnresolved(taken.state, pending.card), taken.card), [taken.card], fromId);
    const next = recordMove(thrown, { card: pending.card, from: pending.actorId, to: "discard", together: true });
    const marked = bumpLastAction(next, "DISCARD", pending.actorId, fromId, taken.card);
    return advanceDeferredOrFinish({ ...marked, public: { ...marked.public, pendingAction: null } });
  }
  // SWAP
  if (pending.step === "CARD") {
    const { player: fromPlayer } = requirePlayer(state, pending.firstPlayerId as string);
    if (!rowCards(fromPlayer).some((candidate) => candidate.id === cardId)) fail("Kartu Swap pertama tidak ditemukan.");
    return { ...state, public: { ...state.public, phase: "PENDING_TARGET_PLAYER", pendingAction: { ...pending, step: "SECOND_PLAYER", firstCardId: cardId } } };
  }
  const firstPlayerId = pending.firstPlayerId as string;
  const secondPlayerId = pending.secondPlayerId as string;
  const first = takeCard(state, firstPlayerId, pending.firstCardId as string, "Kartu Swap tidak ditemukan.");
  const second = takeCard(first.state, secondPlayerId, cardId, "Kartu Swap tidak ditemukan.");
  const { index: i1 } = requirePlayer(state, firstPlayerId);
  const { index: i2 } = requirePlayer(state, secondPlayerId);
  let next = receiveCard(discardUnresolved(second.state, pending.card), i1, second.card, secondPlayerId);
  next = receiveCard(next, i2, first.card, firstPlayerId, true);
  next = recordMove(next, { card: pending.card, from: pending.actorId, to: "discard", together: true });
  next = noteAttack(noteAttack(next, pending.actorId, firstPlayerId, second.card), pending.actorId, secondPlayerId, first.card);
  const marked = bumpLastAction(next, "SWAP", pending.actorId, firstPlayerId, null, secondPlayerId);
  return advanceDeferredOrFinish({ ...marked, public: { ...marked.public, pendingAction: null } });
}

/** Just One More: the target draws exactly one card. A Number card resolves immediately; a Modifier/Action card is resolved fully first ([F5]) before the forced-STAY check runs. */
function resolveJustOneMore(state: Lucky7EngineState, actorId: string, targetPlayerId: string, actionCard: Card): Lucky7EngineState {
  const { index: targetIndex } = requirePlayer(state, targetPlayerId);
  const drawn = drawOne(recordMove(state, { card: actionCard, from: actorId, to: targetPlayerId }));
  const card = drawn.card;
  // The action card is discarded after its draw, so a reshuffle cannot hand it straight back.
  let next: Lucky7EngineState = discardUnresolved({ ...drawn.state, public: { ...drawn.state.public, pendingAction: null } }, actionCard);
  if (card.kind === "MODIFIER" || card.kind === "ACTION") {
    next = recordMove(next, { card, from: "deck", to: targetPlayerId });
    next = recordMove(next, { card: actionCard, from: targetPlayerId, to: "discard", together: true });
    next = { ...next, public: { ...next.public, justOneMoreTargetIds: [...next.public.justOneMoreTargetIds, targetPlayerId] } };
    return beginAction(next, targetPlayerId, card);
  }
  const result = applyNumberDraw(next, targetIndex, card as NumberCard, "deck");
  next = bumpLastAction(recordMove(result.state, { card: actionCard, from: targetPlayerId, to: "discard", together: true }), "JUST_ONE_MORE", actorId, targetPlayerId, card);
  next = { ...next, public: { ...next.public, justOneMoreTargetIds: [...next.public.justOneMoreTargetIds, targetPlayerId] } };
  return advanceDeferredOrFinish(next);
}

/**
 * Flip Four: the target draws up to 4 cards in a row. Number cards resolve immediately; a Modifier/Action card
 * is held in the deferred queue instead of resolving mid-sequence. If the target Busts or hits Lucky 7 before
 * the 4th draw, the remaining forced draws AND every card deferred so far this call are cancelled (discarded
 * unresolved) per docs/02 §1's "(batal jika target Bust atau Lucky 7)" — only cards already deferred from an
 * earlier Flip Four stay queued.
 */
function resolveFlipFour(state: Lucky7EngineState, actorId: string, targetPlayerId: string, actionCard: Card): Lucky7EngineState {
  const { index: targetIndex } = requirePlayer(state, targetPlayerId);
  let working: Lucky7EngineState = recordMove({ ...state, public: { ...state.public, pendingAction: null } }, { card: actionCard, from: actorId, to: targetPlayerId });
  const deferred: DeferredQueueItem[] = [];
  let cancelled = false;
  for (let draw = 0; draw < 4; draw += 1) {
    const drawn = drawOne(working);
    const card = drawn.card;
    working = drawn.state;
    if (card.kind === "MODIFIER" || card.kind === "ACTION") {
      deferred.push({ actorId: targetPlayerId, card });
      working = recordMove(working, { card, from: "deck", to: targetPlayerId });
      continue;
    }
    const result = applyNumberDraw(working, targetIndex, card as NumberCard, "deck");
    working = result.state;
    if (result.outcome === "BUST" || isLucky7(working.public.players[targetIndex].numberCards as NumberCard[])) {
      cancelled = true;
      break;
    }
  }
  working = recordMove(discardUnresolved(working, actionCard), { card: actionCard, from: targetPlayerId, to: "discard", together: true });
  if (cancelled) {
    for (const item of deferred) working = discardUnresolved(working, item.card);
    working = recordDiscards(working, deferred.map((item) => item.card), targetPlayerId);
  } else {
    working = { ...working, public: { ...working.public, deferredQueue: [...working.public.deferredQueue, ...deferred] } };
  }
  return advanceDeferredOrFinish(bumpLastAction(working, "FLIP_FOUR", actorId, targetPlayerId));
}

/** The active player draws one card: HIT. Number cards resolve immediately; Negative Modifiers and Action cards start the pending-target flow. */
export function hit(state: Lucky7EngineState, playerId: string): Lucky7EngineState {
  requireTurn(state, playerId);
  const { index } = requirePlayer(state, playerId);
  const drawn = drawOne(openEvent(state));
  const card = drawn.card;
  let next: Lucky7EngineState = drawn.state;
  if (card.kind === "MODIFIER" || card.kind === "ACTION") return beginAction(recordMove(next, { card, from: "deck", to: playerId }), playerId, card);
  const result = applyNumberDraw(next, index, card as NumberCard, "deck");
  next = bumpLastAction(result.state, "HIT", playerId, null, card);
  return finalizeTurn(next);
}

/** The active player stops drawing this round: STAY. They stay seated (still a valid target for Negative Modifiers/Action cards) but take no more turns. Blocked with no number card yet, and while holding The Zero. */
export function stay(state: Lucky7EngineState, playerId: string): Lucky7EngineState {
  requireTurn(state, playerId);
  const { player, index } = requirePlayer(state, playerId);
  if (player.numberCards.length === 0) fail("Belum ada kartu angka: kamu wajib HIT.");
  if (!canStay(player.numberCards as NumberCard[])) fail("The Zero mengunci STAY: kamu wajib HIT.");
  const players = [...state.public.players];
  players[index] = { ...player, status: "STAY" };
  const opened = openEvent(state);
  return finalizeTurn(bumpLastAction({ ...opened, public: { ...opened.public, players } }, "STAY", playerId));
}

/** Picks a player target for the pending Negative Modifier/Action card (docs/04 §4 `pick-target-player`). */
export function pickTargetPlayer(state: Lucky7EngineState, actorId: string, targetPlayerId: string): Lucky7EngineState {
  const pending = state.public.pendingAction;
  if (!pending) fail("Tidak ada aksi yang menunggu target pemain.");
  if (pending.actorId !== actorId) fail("Bukan giliranmu memilih target.");
  if (pending.step !== "PLAYER" && pending.step !== "SECOND_PLAYER") fail("Langkah saat ini menunggu pilihan kartu, bukan pemain.");
  const validTargets =
    pending.step === "PLAYER"
      ? pending.type === "MODIFIER"
        ? validModifierTargets(state.public.players, state.public.brutalMode)
        : validActionTargets(state.public.players, pending.type, pending.actorId)
      : validActionTargets(state.public.players, pending.type, pending.actorId).filter((id) => id !== pending.firstPlayerId);
  if (!validTargets.includes(targetPlayerId)) fail("Target pemain tidak sah.");
  return resolvePlayerPick(openEvent(state), pending, targetPlayerId);
}

/** Picks a specific card from a player's row for the pending Steal/Swap/Discard (docs/04 §4 `pick-target-card`). `targetPlayerId` is re-checked against the step currently in progress. */
export function pickTargetCard(state: Lucky7EngineState, actorId: string, targetPlayerId: string, cardId: string): Lucky7EngineState {
  const pending = state.public.pendingAction;
  if (!pending) fail("Tidak ada aksi yang menunggu target kartu.");
  if (pending.actorId !== actorId) fail("Bukan giliranmu memilih kartu.");
  if (pending.step !== "CARD" && pending.step !== "SECOND_CARD") fail("Langkah saat ini menunggu pilihan pemain, bukan kartu.");
  const expectedPlayerId = pending.step === "CARD" ? pending.firstPlayerId : pending.secondPlayerId;
  if (expectedPlayerId !== targetPlayerId) fail("Pemain tidak sesuai dengan langkah yang sedang berjalan.");
  return resolveCardPick(openEvent(state), pending, cardId);
}

/** Brutal Mode only: the player who just reached Lucky 7 chooses +15 for themselves or -15 to one opponent (docs/02 §3, docs/04 §4 `choose-lucky7-bonus`). */
export function chooseLucky7Bonus(state: Lucky7EngineState, playerId: string, mode: "self" | "opponent", targetPlayerId?: string): Lucky7EngineState {
  if (state.public.phase !== "PENDING_BRUTAL_LUCKY7_CHOICE" || !state.public.pendingBrutalLucky7) fail("Tidak ada pilihan bonus Lucky 7 yang menunggu.");
  if (state.public.pendingBrutalLucky7.playerId !== playerId) fail("Bukan giliranmu memilih bonus Lucky 7.");
  const opened = openEvent(state);
  const cleared: Lucky7EngineState = bumpLastAction({ ...opened, public: { ...opened.public, pendingBrutalLucky7: null } }, "LUCKY7_BONUS", playerId, mode === "opponent" ? (targetPlayerId ?? null) : null);
  if (mode === "self") return finishRound(cleared);
  if (!targetPlayerId || targetPlayerId === playerId) fail("Pilih satu lawan untuk menerima -15 poin.");
  requirePlayer(cleared, targetPlayerId);
  return finishRound(cleared, (scored) =>
    scored.map((player) => {
      if (player.id === playerId) return { ...player, roundScore: player.roundScore - LUCKY_7_BONUS, totalScore: player.totalScore - LUCKY_7_BONUS };
      if (player.id === targetPlayerId) return { ...player, roundScore: player.roundScore - LUCKY_7_BONUS, totalScore: player.totalScore - LUCKY_7_BONUS };
      return player;
    }),
  );
}

/**
 * Host-only restart (docs/05 task 2.2, same convention as Nine Lives `restart-game`): ends the game right away
 * with no winner and no round points, regardless of the current phase. Everyone returns to the lobby through the
 * platform's normal rematch flow (`return-to-lobby`); the host-only check happens in the adapter, not here.
 */
export function restartGame(state: Lucky7EngineState): Lucky7EngineState {
  const opened = openEvent(state);
  return {
    ...opened,
    public: {
      ...opened.public,
      players: opened.public.players.map((player) => ({ ...player, lastAttackerId: undefined })),
      phase: "GAME_OVER",
      winnerId: null,
      suddenDeathContenderIds: null,
      pendingAction: null,
      pendingBrutalLucky7: null,
      justOneMoreTargetIds: [],
      deferredQueue: [],
    },
  };
}

/** Starts the next round from a `ROUND_OVER` state: resets every player's row, keeps totals, and opens with the previous round's top scorer (docs/README.md F3). */
export function startNextRound(state: Lucky7EngineState): Lucky7EngineState {
  if (state.public.phase !== "ROUND_OVER") fail("Ronde saat ini belum selesai.");
  const topScore = Math.max(...state.public.players.map((player) => player.roundScore));
  const startIndex = state.public.players.findIndex((player) => player.roundScore === topScore);
  // Only the discard pile is ever reshuffled, and only once the draw pile runs out (drawCard): finished rows go to it.
  const discardPile = [...state.discardPile, ...state.public.players.flatMap((player) => [...player.numberCards, ...player.modifiers])];
  const drawPile = state.drawPile;
  const players = state.public.players.map((player) => ({ ...player, status: "ACTIVE" as const, numberCards: [], modifiers: [], roundScore: 0 }));
  const startPlayerId = players[startIndex < 0 ? 0 : startIndex]!.id;
  return {
    public: {
      ...openEvent(state).public,
      phase: "DRAWING",
      players,
      currentPlayerIndex: startIndex < 0 ? 0 : startIndex,
      drawPileCount: drawPile.length,
      discardPileCount: discardPile.length,
      topDiscard: topDiscard(discardPile),
      pendingAction: null,
      pendingBrutalLucky7: null,
      justOneMoreTargetIds: [],
      deferredQueue: [],
      lastAction: { seq: (state.public.lastAction?.seq ?? 0) + 1, kind: "NEW_ROUND", byPlayerId: startPlayerId, targetPlayerId: null, secondTargetPlayerId: null, card: null },
    },
    drawPile,
    discardPile,
  };
}
