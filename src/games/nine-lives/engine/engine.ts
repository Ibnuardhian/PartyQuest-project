import {
  BUST_ANIMATION_MS, BUST_LIMIT, DEFAULT_PLAYER_SECONDS, HAND_SIZE, UNTIMED_PLAYER_SECONDS, MAX_PLAYER_SECONDS, MAX_PLAYERS, MIN_PLAYER_SECONDS, MIN_PLAYERS,
  NineLivesRuleError, REVERSE_HOLD_MS, turnHeld, STANDARD_STEAL, STARTING_SCORE_CARDS, SUPER_STEAL_MAX, SUPER_STEAL_SELECT_MS,
  type BustResult, type Card, type NineLivesAction, type NineLivesContext, type NineLivesSettings, type NineLivesState, type PlayerStats,
} from "@/games/nine-lives/contract";
import { buildDeck, cardRank, totalAfter, validateDeck } from "@/games/nine-lives/deck";

/**
 * Nine Lives state machine (docs/02). Pure: no React, database, or network; time and randomness come from the
 * context so the `/dev` sandbox can pause and step back. Every function returns a new state.
 */

function fail(message: string): never {
  throw new NineLivesRuleError(message);
}

function cryptoRandom(): number {
  const sample = new Uint32Array(1);
  globalThis.crypto.getRandomValues(sample);
  return sample[0]! / 0x1_0000_0000;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap]!, result[index]!];
  }
  return result;
}

const iso = (ms: number) => new Date(ms).toISOString();

export function validateNineLivesSettings(raw: unknown): NineLivesSettings {
  const input = (raw ?? {}) as Partial<NineLivesSettings>;
  const playerSeconds = input.playerSeconds ?? DEFAULT_PLAYER_SECONDS;
  const untimed = playerSeconds === UNTIMED_PLAYER_SECONDS;
  if (!Number.isInteger(playerSeconds) || (!untimed && (playerSeconds < MIN_PLAYER_SECONDS || playerSeconds > MAX_PLAYER_SECONDS))) {
    fail(`Waktu per pemain harus ${MIN_PLAYER_SECONDS}–${MAX_PLAYER_SECONDS} detik, atau 0 untuk mode Santai.`);
  }
  return { playerSeconds };
}

/**
 * R3: every game seats the players in a fresh random order (not the lobby order), so who goes first and who follows
 * whom change from game to game. The adapter applies it before dealing; seat 1 of the result starts.
 */
export function randomSeatOrder<T>(players: readonly T[], random: () => number = cryptoRandom): T[] {
  return shuffle(players, random);
}

/** TASK-2.1: shuffle 91 cards, deal 4 hidden + 4 score cards per player, the rest is the draw pile. Seat 1 starts (R3). */
export function createNineLivesGame(players: ReadonlyArray<{ id: string; name: string; color?: string | null }>, rawSettings: unknown, ctx: NineLivesContext): NineLivesState {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) fail(`Nine Lives dimainkan ${MIN_PLAYERS}–${MAX_PLAYERS} pemain.`);
  if (new Set(players.map((player) => player.id)).size !== players.length) fail("Id pemain harus unik.");
  const settings = validateNineLivesSettings(rawSettings);
  const random = ctx.random ?? cryptoRandom;
  validateDeck();
  const deck = shuffle(buildDeck(), random);
  const hands: Record<string, Card[]> = {};
  const scorePiles: Record<string, Card[]> = {};
  for (const player of players) {
    hands[player.id] = deck.splice(0, HAND_SIZE);
    scorePiles[player.id] = deck.splice(0, STARTING_SCORE_CARDS);
  }
  const clockMs = settings.playerSeconds * 1000;
  const state: NineLivesState = {
    settings,
    secret: { drawPile: deck, discardPile: [], hands, scorePiles },
    public: {
      phase: "PLAYING",
      players: players.map((player, seatIndex) => ({ id: player.id, name: player.name, seatIndex, color: player.color ?? null, handCount: 0, scoreCount: 0, clockRemainingMs: clockMs })),
      currentTurnIndex: 0,
      direction: 1,
      currentTotal: 0,
      drawPileCount: 0,
      initialDrawPileCount: deck.length,
      cardsDrawnFromPile: 0,
      discardPileCount: 0,
      topDiscardCard: null,
      activeSuperStealByPlayerId: null,
      lastPlayedByPlayerId: null,
      previousOtherPlayerId: null,
      bustPlayerId: null,
      lastBust: null,
      untimed: settings.playerSeconds === UNTIMED_PLAYER_SECONDS,
      lastEffect: null,
      clockPlayerId: null,
      clockStartedAt: null,
      phaseDeadlineAt: null,
      stealTargetIds: [],
      winnerIds: [],
      stats: Object.fromEntries(players.map((player) => [player.id, emptyStats()])),
      endReason: null,
    },
  };
  startClock(state, ctx.now);
  return syncCounts(state);
}

/** Mirrors the secret piles into the public counts (only counts and the top discard are public). */
function syncCounts(state: NineLivesState): NineLivesState {
  const { secret, public: pub } = state;
  for (const player of pub.players) {
    player.handCount = secret.hands[player.id]?.length ?? 0;
    player.scoreCount = secret.scorePiles[player.id]?.length ?? 0;
  }
  pub.drawPileCount = secret.drawPile.length;
  pub.discardPileCount = secret.discardPile.length;
  pub.topDiscardCard = secret.discardPile.at(-1) ?? null;
  return state;
}

function currentPlayerId(state: NineLivesState) {
  return state.public.players[state.public.currentTurnIndex]!.id;
}

function indexOf(state: NineLivesState, playerId: string) {
  return state.public.players.findIndex((player) => player.id === playerId);
}

function step(state: NineLivesState, from: number, times = 1) {
  const count = state.public.players.length;
  let index = from;
  for (let move = 0; move < times; move += 1) index = (index + state.public.direction + count) % count;
  return index;
}

/** Starts the chess clock of the player whose turn it is (K3). */
function startClock(state: NineLivesState, at: number) {
  const pub = state.public;
  const player = pub.players[pub.currentTurnIndex]!;
  pub.phase = "PLAYING";
  pub.clockPlayerId = player.id;
  pub.clockStartedAt = iso(at);
  // Santai: the turn is tracked (offline rule) but has no deadline.
  pub.phaseDeadlineAt = pub.untimed ? null : iso(at + player.clockRemainingMs);
}

/** Stops the running clock at `at` and books the time used. */
function stopClock(state: NineLivesState, at: number) {
  const pub = state.public;
  if (!pub.clockPlayerId || !pub.clockStartedAt) return;
  const player = pub.players.find((item) => item.id === pub.clockPlayerId)!;
  player.clockRemainingMs = Math.max(0, player.clockRemainingMs - Math.max(0, at - Date.parse(pub.clockStartedAt)));
  pub.clockPlayerId = null;
  pub.clockStartedAt = null;
  pub.phaseDeadlineAt = null;
}

function draw(state: NineLivesState, playerId: string) {
  const card = state.secret.drawPile.pop();
  if (!card) return;
  state.secret.hands[playerId]!.push(card);
  state.public.cardsDrawnFromPile += 1;
}

function winners(state: NineLivesState) {
  const counts = state.public.players.map((player) => state.secret.scorePiles[player.id]?.length ?? 0);
  const best = Math.max(...counts);
  return state.public.players.filter((_, index) => counts[index] === best).map((player) => player.id);
}

function endGame(state: NineLivesState, reason: NonNullable<NineLivesState["public"]["endReason"]>) {
  const pub = state.public;
  pub.phase = "GAME_OVER";
  pub.clockPlayerId = null;
  pub.clockStartedAt = null;
  pub.phaseDeadlineAt = null;
  pub.stealTargetIds = [];
  pub.activeSuperStealByPlayerId = null;
  pub.endReason = reason;
  pub.winnerIds = winners(state);
}

/** Moves up to `count` score cards from victim to receiver, plus the whole discard pile (R2: the bust card is in it). */
function transferSpoils(state: NineLivesState, receiverId: string, victimId: string | null, count: number) {
  const { secret } = state;
  const victimPile = victimId ? secret.scorePiles[victimId]! : [];
  const stolen = victimPile.splice(Math.max(0, victimPile.length - count), count);
  const swept = secret.discardPile.splice(0);
  secret.scorePiles[receiverId]!.push(...stolen, ...swept);
  const stats = statsOf(state, receiverId);
  stats.biggestGain = Math.max(stats.biggestGain, stolen.length + swept.length);
  if (victimId !== receiverId) stats.pointsStolen += stolen.length;
  return { stolen: stolen.length, swept: swept.length };
}

const emptyStats = (): PlayerStats => ({ busts: 0, bustStreak: 0, bestBustStreak: 0, biggestGain: 0, pointsStolen: 0 });

function statsOf(state: NineLivesState, playerId: string): PlayerStats {
  const all = (state.public.stats ??= {});
  return (all[playerId] ??= emptyStats());
}

/** A bust extends this player's streak and breaks everyone else's. */
function recordBust(state: NineLivesState, playerId: string) {
  for (const player of state.public.players) if (player.id !== playerId) statsOf(state, player.id).bustStreak = 0;
  const stats = statsOf(state, playerId);
  stats.busts += 1;
  stats.bustStreak += 1;
  stats.bestBustStreak = Math.max(stats.bestBustStreak, stats.bustStreak);
}

/** After the spoils: total back to 0, then either the game ends (empty draw pile, R10) or a short pause before the next round. */
function closeRound(state: NineLivesState, at: number) {
  const pub = state.public;
  pub.currentTotal = 0;
  pub.activeSuperStealByPlayerId = null;
  pub.stealTargetIds = [];
  pub.currentTurnIndex = indexOf(state, pub.bustPlayerId!);
  syncCounts(state);
  if (state.secret.drawPile.length === 0) {
    endGame(state, "bust-after-empty-pile");
    return;
  }
  pub.phase = "BUST_ANIMATION";
  pub.phaseDeadlineAt = iso(at + BUST_ANIMATION_MS);
}

/** Player who receives a standard steal (K4): the last other player who played a card. */
function standardReceiver(state: NineLivesState, bustPlayerId: string, lastPlayed: string | null, previousOther: string | null) {
  if (lastPlayed && lastPlayed !== bustPlayerId) return lastPlayed;
  if (previousOther && previousOther !== bustPlayerId) return previousOther;
  // Nobody else has played yet (a Skip chain at the very start): the seat before the bust player in turn order.
  const pub = state.public;
  const count = pub.players.length;
  return pub.players[(indexOf(state, bustPlayerId) - pub.direction + count) % count]!.id;
}

/** Opponents a Curi 9 owner may rob: anyone else with at least one score card. */
function stealTargets(state: NineLivesState, ownerId: string) {
  return state.public.players.filter((player) => player.id !== ownerId && (state.secret.scorePiles[player.id]?.length ?? 0) > 0).map((player) => player.id);
}

function playCard(state: NineLivesState, playerId: string, cardId: string, at: number) {
  const pub = state.public;
  const hand = state.secret.hands[playerId]!;
  const cardIndex = hand.findIndex((card) => card.id === cardId);
  const card = hand.splice(cardIndex, 1)[0]!;
  stopClock(state, at);
  state.secret.discardPile.push(card);
  const newTotal = totalAfter(pub.currentTotal, card);
  const lastPlayed = pub.lastPlayedByPlayerId;
  const previousOther = pub.previousOtherPlayerId;
  if (lastPlayed !== playerId) pub.previousOtherPlayerId = lastPlayed;
  pub.lastPlayedByPlayerId = playerId;

  if (newTotal > BUST_LIMIT) {
    // MELEDAK: the bust player still draws a replacement, then the spoils are settled.
    draw(state, playerId);
    pub.currentTotal = newTotal;
    pub.bustPlayerId = playerId;
    recordBust(state, playerId);
    const armedBy = pub.activeSuperStealByPlayerId;
    pub.activeSuperStealByPlayerId = null;
    if (armedBy && armedBy !== playerId) {
      const targets = stealTargets(state, armedBy);
      pub.lastBust = { bustPlayerId: playerId, bustTotal: newTotal, receiverPlayerId: armedBy, victimPlayerId: null, stolenScoreCards: 0, sweptDiscardCards: 0, superSteal: true };
      if (targets.length > 0) {
        pub.phase = "SUPER_STEAL_SELECT";
        pub.stealTargetIds = targets;
        pub.activeSuperStealByPlayerId = armedBy;
        pub.phaseDeadlineAt = iso(at + SUPER_STEAL_SELECT_MS);
        syncCounts(state);
        return;
      }
      // Nobody has points to rob: the owner still sweeps the discard pile.
      const moved = transferSpoils(state, armedBy, null, 0);
      pub.lastBust = { ...pub.lastBust, sweptDiscardCards: moved.swept };
      closeRound(state, at);
      return;
    }
    const receiver = standardReceiver(state, playerId, lastPlayed, previousOther);
    const moved = transferSpoils(state, receiver, playerId, STANDARD_STEAL);
    pub.lastBust = { bustPlayerId: playerId, bustTotal: newTotal, receiverPlayerId: receiver, victimPlayerId: playerId, stolenScoreCards: moved.stolen, sweptDiscardCards: moved.swept, superSteal: false };
    closeRound(state, at);
    return;
  }

  // AMAN: draw back to 4, arm or expire Curi 9, apply Reverse / Skip.
  pub.currentTotal = newTotal;
  draw(state, playerId);
  pub.activeSuperStealByPlayerId = card.effect === "SUPER_STEAL" ? playerId : null;
  syncCounts(state);
  if (state.secret.drawPile.length === 0 && state.secret.hands[playerId]!.length === 0) {
    endGame(state, "hand-empty");
    return;
  }
  if (card.effect === "REVERSE") pub.direction = pub.direction === 1 ? -1 : 1;
  if (card.effect === "REVERSE" || card.effect === "SKIP") {
    const skippedPlayerId = card.effect === "SKIP" ? pub.players[step(state, pub.currentTurnIndex, 1)]!.id : null;
    pub.lastEffect = { seq: (pub.lastEffect?.seq ?? 0) + 1, kind: card.effect, byPlayerId: playerId, skippedPlayerId, direction: pub.direction };
  }
  pub.currentTurnIndex = step(state, pub.currentTurnIndex, card.effect === "SKIP" ? 2 : 1);
  // A REVERSE holds the next turn until its burst and sound are over.
  startClock(state, card.effect === "REVERSE" ? at + REVERSE_HOLD_MS : at);
}

function pickTarget(state: NineLivesState, targetId: string, at: number) {
  const pub = state.public;
  const owner = pub.activeSuperStealByPlayerId!;
  const moved = transferSpoils(state, owner, targetId, SUPER_STEAL_MAX);
  pub.lastBust = { ...pub.lastBust!, victimPlayerId: targetId, stolenScoreCards: moved.stolen, sweptDiscardCards: moved.swept };
  closeRound(state, at);
}

/** Deadline of the current timed step, in ms (turn clock, Curi 9 pick, or bust pause). */
export function phaseDeadline(state: NineLivesState): number | null {
  return state.public.phaseDeadlineAt ? Date.parse(state.public.phaseDeadlineAt) : null;
}

/** K6: lowest card that keeps the total at 9 or below; if every card busts, the lowest card. Ties by card id. */
export function autoPlayCard(hand: readonly Card[], total: number): Card | null {
  if (hand.length === 0) return null;
  const sorted = [...hand].sort((a, b) => cardRank(a) - cardRank(b) || a.id.localeCompare(b.id));
  return sorted.find((card) => totalAfter(total, card) <= BUST_LIMIT) ?? sorted[0]!;
}

export function applyNineLivesAction(state: NineLivesState, action: NineLivesAction, ctx: NineLivesContext): NineLivesState {
  const pub = state.public;
  if (pub.phase === "GAME_OVER") fail("Permainan sudah selesai.");
  if (indexOf(state, action.playerId) < 0) fail("Pemain tidak ditemukan.");
  const deadline = phaseDeadline(state);
  const next = structuredClone(state);
  switch (action.type) {
    case "play-card": {
      if (pub.phase !== "PLAYING") fail("Belum waktunya membuang kartu.");
      if (currentPlayerId(state) !== action.playerId) fail("Bukan giliranmu.");
      if (turnHeld(pub, ctx.now)) fail("Tunggu sebentar, arah giliran sedang berbalik.");
      if (deadline !== null && ctx.now >= deadline) fail("Waktumu habis; kartu terendahmu dimainkan otomatis.");
      if (!state.secret.hands[action.playerId]!.some((card) => card.id === action.cardId)) fail("Kartu itu tidak ada di tanganmu.");
      playCard(next, action.playerId, action.cardId, ctx.now);
      return next;
    }
    case "restart-game": {
      endGame(next, "host-restart");
      next.public.winnerIds = [];
      return next;
    }
    case "pick-steal-target": {
      if (pub.phase !== "SUPER_STEAL_SELECT") fail("Tidak ada Curi 9 yang menunggu.");
      if (pub.activeSuperStealByPlayerId !== action.playerId) fail("Hanya pemilik Curi 9 yang memilih target.");
      if (deadline !== null && ctx.now >= deadline) fail("Waktu memilih target sudah habis.");
      if (!pub.stealTargetIds.includes(action.targetPlayerId)) fail("Target tidak sah: pilih lawan yang punya kartu poin.");
      pickTarget(next, action.targetPlayerId, ctx.now);
      return next;
    }
  }
}

/**
 * K6 (offline): plays the current player's lowest safe card right now, as if their clock ran out, without waiting
 * for the deadline. The adapter calls it when the player is offline on their turn. Null outside PLAYING.
 */
export function autoPlayCurrentTurn(state: NineLivesState, ctx: NineLivesContext): NineLivesState | null {
  if (state.public.phase !== "PLAYING") return null;
  const draft: NineLivesState = structuredClone(state);
  const playerId = currentPlayerId(draft);
  const card = autoPlayCard(draft.secret.hands[playerId]!, draft.public.currentTotal);
  if (!card) endGame(draft, "hand-empty");
  else playCard(draft, playerId, card.id, ctx.now);
  return draft;
}

/**
 * Server-time housekeeping: an expired chess clock plays the lowest safe card (K6), an expired Curi 9 pick robs the
 * opponent with the most points (ties random), and the bust pause opens the next round. Steps run at their own
 * deadline, so a late request replays them in order. Returns null when nothing is due.
 */
export function advanceNineLives(state: NineLivesState, ctx: NineLivesContext): NineLivesState | null {
  let next: NineLivesState | null = null;
  const random = ctx.random ?? cryptoRandom;
  // Each loop resolves one due step; the game always ends because every auto-play removes a card from a hand.
  for (let guard = 0; guard < 500; guard += 1) {
    const current: NineLivesState = next ?? state;
    const deadline = phaseDeadline(current);
    if (current.public.phase === "GAME_OVER" || deadline === null || ctx.now < deadline) break;
    const draft: NineLivesState = structuredClone(current);
    const pub = draft.public;
    if (pub.phase === "PLAYING") {
      const playerId = currentPlayerId(draft);
      const card = autoPlayCard(draft.secret.hands[playerId]!, pub.currentTotal);
      if (!card) endGame(draft, "hand-empty");
      else playCard(draft, playerId, card.id, deadline);
    } else if (pub.phase === "SUPER_STEAL_SELECT") {
      const counts = pub.stealTargetIds.map((id) => draft.secret.scorePiles[id]!.length);
      const best = Math.max(...counts);
      const top = pub.stealTargetIds.filter((_, index) => counts[index] === best);
      pickTarget(draft, top[Math.floor(random() * top.length)]!, deadline);
    } else if (pub.phase === "BUST_ANIMATION") {
      startClock(draft, deadline);
    }
    next = draft;
  }
  return next;
}

/** Final standings, highest score first; joint champions share rank 1. */
export function standings(state: NineLivesState) {
  const rows = state.public.players.map((player) => ({ playerId: player.id, name: player.name, score: state.secret.scorePiles[player.id]?.length ?? 0 }));
  rows.sort((a, b) => b.score - a.score);
  return rows.map((row) => ({ ...row, rank: rows.findIndex((other) => other.score === row.score) + 1 }));
}

/** Indonesian label for the draw counter, e.g. "Kartu ke-12 dari 59". */
export function drawCounterLabel(state: NineLivesState) {
  return `Kartu ke-${state.public.cardsDrawnFromPile} dari ${state.public.initialDrawPileCount}`;
}

/** Re-checks the invariant that no card is lost or duplicated (91 cards across all piles). */
export function countAllCards(state: NineLivesState) {
  const { secret } = state;
  return secret.drawPile.length + secret.discardPile.length
    + Object.values(secret.hands).reduce((sum, hand) => sum + hand.length, 0)
    + Object.values(secret.scorePiles).reduce((sum, pile) => sum + pile.length, 0);
}

/** Bust summary sentence for screens. */
export function describeBust(state: Pick<NineLivesState, "public">, bust: BustResult) {
  const name = (id: string | null) => state.public.players.find((player) => player.id === id)?.name ?? "—";
  if (bust.superSteal) {
    const from = bust.victimPlayerId ? ` dari ${name(bust.victimPlayerId)}` : "";
    return `${name(bust.bustPlayerId)} meledak di ${bust.bustTotal}. Lewat Curi 9, ${name(bust.receiverPlayerId)} mengambil ${bust.stolenScoreCards} kartu poin${from} dan ${bust.sweptDiscardCards} kartu dari Pot.`;
  }
  return `${name(bust.bustPlayerId)} meledak di ${bust.bustTotal}. ${name(bust.receiverPlayerId)} mencuri ${bust.stolenScoreCards} kartu poin dan ${bust.sweptDiscardCards} kartu dari Pot.`;
}
