/**
 * Pure Release 1 engine. Every operation clones the state, so a rejected action (RuleError) changes nothing.
 * `public` is safe to show to everyone; `secret` holds hands, draw pile order (index 0 = top), and peeks.
 *
 * A card is played in two steps: `playCard` puts it on the table (phase "pending"), `resolvePlay` runs its
 * effect. The "Eits!" window of phase 2 goes between the two.
 */

import { CARDS, copiesIn, type Card, type CardType, type ProfileId } from "../cards";
import { deal, PEEK_SIZE, RuleError, shuffle, type RandomInt } from "../rules";

export type Phase = "turn" | "pending" | "favor" | "alter" | "heck" | "duel-place" | "duel-swap" | "defuse" | "reinsert" | "game-over";
export type Charm = "gold-charm" | "burnt-charm";

export interface PublicPlayer {
  id: string;
  alive: boolean;
  handCount: number;
  /** The bomb that eliminated this player. */
  bomb: Card | null;
}

export interface PublicState {
  profile: ProfileId;
  phase: Phase;
  /** In seat (turn) order. */
  players: PublicPlayer[];
  currentPlayerIndex: number;
  /** Turns the current player still has to take, this one included. */
  turnsOwed: number;
  /** The current turns come from an attack, so a counter-attack stacks on them. */
  attacked: boolean;
  drawPileCount: number;
  discardPile: Card[];
  playmat: Card[];
  /** The card being resolved. `type` is what it counts as (differs from the card for the gold charm). */
  pending: { actorId: string; type: CardType; targetId: string | null } | null;
  /** Who has to defuse or be eliminated, and why. */
  danger: { playerId: string; source: "bomb"; bomb: Card } | { playerId: string; source: "burnt-charm" } | null;
  /** Top cards shown to everyone by "Buka 3", until the draw pile changes. */
  revealed: Card[];
  /** Outcome of the latest "Adu Jimat"; both charms are face up by then. */
  lastDuel: { actorId: string; targetId: string; goldHolderId: string; burntHolderId: string } | null;
  winnerId: string | null;
}

export interface SecretState {
  hands: Record<string, Card[]>;
  drawPile: Card[];
  /** What one player currently knows of the top of the pile ("Intip 3", "Susun 3"). */
  peek: { playerId: string; cards: Card[] } | null;
  /** The card taken from the bottom by "Gali Bawah", not yet kept or put back. */
  held: Card | null;
  /** The two charms during a duel: actor's card first, target's second. */
  duel: Card[];
  /** Out of the game: unused box cards and eliminated hands. */
  removed: Card[];
}

export interface GameState {
  public: PublicState;
  secret: SecretState;
}

function fail(message: string): never {
  throw new RuleError(message);
}

export function createGame(profile: ProfileId, playerIds: readonly string[], randomInt: RandomInt): GameState {
  if (new Set(playerIds).size !== playerIds.length) fail("Pemain ganda.");
  const { hands, drawPile, playmat, removed } = deal(profile, playerIds.length, randomInt);
  const seats = shuffle(playerIds, randomInt);
  return {
    public: {
      profile,
      phase: "turn",
      players: seats.map((id, index) => ({ id, alive: true, handCount: hands[index]!.length, bomb: null })),
      currentPlayerIndex: 0,
      turnsOwed: 1,
      attacked: false,
      drawPileCount: drawPile.length,
      discardPile: [],
      playmat,
      pending: null,
      danger: null,
      revealed: [],
      lastDuel: null,
      winnerId: null,
    },
    secret: { hands: Object.fromEntries(seats.map((id, index) => [id, hands[index]!])), drawPile, peek: null, held: null, duel: [], removed },
  };
}

export function currentPlayerId(state: GameState): string {
  return state.public.players[state.public.currentPlayerIndex]!.id;
}

/** Runs `change` on a copy and re-derives the public counts. */
function update(state: GameState, change: (next: GameState) => void): GameState {
  const next = structuredClone(state);
  change(next);
  next.public.drawPileCount = next.secret.drawPile.length;
  for (const player of next.public.players) player.handCount = next.secret.hands[player.id]!.length;
  return next;
}

function requirePhase(state: GameState, phase: Phase) {
  if (state.public.phase !== phase) fail("Aksi ini tidak bisa dilakukan sekarang.");
}

function requireTurn(state: GameState, playerId: string) {
  requirePhase(state, "turn");
  if (currentPlayerId(state) !== playerId) fail("Bukan giliranmu.");
}

function requireOpponent(state: GameState, actorId: string, targetId: string | null): string {
  const target = state.public.players.find((player) => player.id === targetId);
  if (!target || !target.alive || target.id === actorId) fail("Pilih pemain lain yang masih bermain.");
  return target.id;
}

function findInHand(state: GameState, playerId: string, cardId: string): Card {
  return state.secret.hands[playerId]?.find((card) => card.id === cardId) ?? fail("Kartu itu tidak ada di tanganmu.");
}

function removeFromHand(state: GameState, playerId: string, cardId: string): Card {
  const card = findInHand(state, playerId, cardId);
  state.secret.hands[playerId] = state.secret.hands[playerId]!.filter((other) => other.id !== cardId);
  return card;
}

/** A used card goes to the discard pile; the gold charm goes back to the playmat. */
function spend(state: GameState, card: Card) {
  if (card.type === "gold-charm") state.public.playmat.push(card);
  else state.public.discardPile.push(card);
}

/** Anything that changes the draw pile makes earlier looks at it stale. */
function setDrawPile(state: GameState, drawPile: Card[]) {
  state.secret.drawPile = drawPile;
  state.secret.peek = null;
  state.public.revealed = [];
}

function nextAliveIndex(state: GameState): number {
  const { players, currentPlayerIndex } = state.public;
  for (let step = 1; step <= players.length; step += 1) {
    const index = (currentPlayerIndex + step) % players.length;
    if (players[index]!.alive) return index;
  }
  return currentPlayerIndex;
}

function passTurn(state: GameState, index: number, turns: number, attacked: boolean) {
  Object.assign(state.public, { phase: "turn", pending: null, danger: null, currentPlayerIndex: index, turnsOwed: turns, attacked });
}

/** Ends one of the current player's turns. */
function endTurn(state: GameState) {
  if (state.public.turnsOwed > 1) passTurn(state, state.public.currentPlayerIndex, state.public.turnsOwed - 1, state.public.attacked);
  else passTurn(state, nextAliveIndex(state), 1, false);
}

function backToTurn(state: GameState) {
  state.public.phase = "turn";
  state.public.pending = null;
}

function eliminate(state: GameState, playerId: string) {
  const player = state.public.players.find((other) => other.id === playerId)!;
  player.alive = false;
  if (state.public.danger?.source === "bomb") player.bomb = state.public.danger.bomb;
  for (const card of state.secret.hands[playerId]!) (card.type === "gold-charm" ? state.public.playmat : state.secret.removed).push(card);
  state.secret.hands[playerId] = [];
  if (state.secret.peek?.playerId === playerId) state.secret.peek = null;
}

/** The player in danger is gone: finish the game, or move on. Their owed turns are lost. */
function lose(state: GameState) {
  const { playerId } = state.public.danger!;
  eliminate(state, playerId);
  const alive = state.public.players.filter((player) => player.alive);
  if (alive.length === 1) {
    Object.assign(state.public, { phase: "game-over", pending: null, danger: null, winnerId: alive[0]!.id });
    state.secret.peek = null;
  } else if (playerId === currentPlayerId(state)) passTurn(state, nextAliveIndex(state), 1, false);
  else endTurn(state);
}

function canDefuse(state: GameState, playerId: string) {
  return state.secret.hands[playerId]!.some((card) => card.type === "defuse" || card.type === "gold-charm");
}

/** Opens the defuse choice, or eliminates at once when there is nothing to choose. */
function endanger(state: GameState, danger: NonNullable<PublicState["danger"]>) {
  state.public.danger = danger;
  state.public.pending = null;
  state.public.phase = "defuse";
  if (!canDefuse(state, danger.playerId)) lose(state);
}

/** A card has just left the draw pile for `playerId`'s turn. */
function receive(state: GameState, playerId: string, card: Card) {
  if (card.type === "bomb") return endanger(state, { playerId, source: "bomb", bomb: card });
  state.secret.hands[playerId]!.push(card);
  endTurn(state);
}

function takeTop(state: GameState): Card {
  const [card, ...rest] = state.secret.drawPile;
  if (!card) fail("Tumpukan tarik kosong.");
  setDrawPile(state, rest);
  return card;
}

function takeBottom(state: GameState): Card {
  const card = state.secret.drawPile.at(-1) ?? fail("Tumpukan tarik kosong.");
  setDrawPile(state, state.secret.drawPile.slice(0, -1));
  return card;
}

/** Ends the turn by drawing the top card. */
export function drawCard(state: GameState, playerId: string): GameState {
  requireTurn(state, playerId);
  return update(state, (next) => receive(next, playerId, takeTop(next)));
}

/** Types the gold charm can be played as: the profile's turn cards. "Adu Jimat" needs the charm on the playmat. */
export function charmChoices(profile: ProfileId): CardType[] {
  return (Object.keys(CARDS) as CardType[]).filter((type) => CARDS[type].timing === "turn" && type !== "armageddon" && copiesIn(profile, type) > 0);
}

export function playCard(state: GameState, playerId: string, cardId: string, options: { targetId?: string; as?: CardType } = {}): GameState {
  requireTurn(state, playerId);
  const card = findInHand(state, playerId, cardId);
  let type = card.type;
  if (card.type === "gold-charm") {
    if (!options.as || !charmChoices(state.public.profile).includes(options.as)) fail("Pilih kartu yang ditiru Jimat Emas.");
    type = options.as;
  } else {
    if (options.as) fail("Hanya Jimat Emas yang bisa meniru kartu lain.");
    if (CARDS[type].timing !== "turn") fail("Kartu ini tidak bisa dimainkan sendiri.");
  }

  let targetId: string | null = null;
  if (CARDS[type].needsTarget) targetId = requireOpponent(state, playerId, options.targetId ?? null);
  else if (options.targetId) fail("Kartu ini tidak memakai target.");
  if (type === "favor" && state.secret.hands[targetId!]!.length === 0) fail("Pemain itu tidak punya kartu.");
  if (type === "armageddon" && state.public.playmat.length < 2) fail("Kedua jimat harus ada di alas.");

  return update(state, (next) => {
    spend(next, removeFromHand(next, playerId, cardId));
    next.public.pending = { actorId: playerId, type, targetId };
    next.public.phase = "pending";
  });
}

export function resolvePlay(state: GameState, randomInt: RandomInt): GameState {
  requirePhase(state, "pending");
  return update(state, (next) => {
    const { actorId, type, targetId } = next.public.pending!;
    const top = () => next.secret.drawPile.slice(0, PEEK_SIZE);
    switch (type) {
      case "attack":
      case "targeted-attack": {
        const index = type === "attack" ? nextAliveIndex(next) : next.public.players.findIndex((player) => player.id === targetId);
        return passTurn(next, index, next.public.attacked ? next.public.turnsOwed + 2 : 2, true);
      }
      case "skip":
        return endTurn(next);
      case "favor":
        if (next.secret.hands[targetId!]!.length === 0) return backToTurn(next);
        next.public.phase = "favor";
        return;
      case "shuffle":
        setDrawPile(next, shuffle(next.secret.drawPile, randomInt));
        return backToTurn(next);
      case "see-3":
        next.secret.peek = { playerId: actorId, cards: top() };
        return backToTurn(next);
      case "alter-3":
        next.secret.peek = { playerId: actorId, cards: top() };
        next.public.phase = "alter";
        return;
      case "reveal-3":
        next.public.revealed = top();
        return backToTurn(next);
      case "draw-bottom":
        next.public.pending = null;
        return receive(next, actorId, takeBottom(next));
      case "raising-heck": {
        const card = takeBottom(next);
        // A bomb cannot be kept or put back quietly: taking it is drawing it.
        if (card.type === "bomb") return endanger(next, { playerId: actorId, source: "bomb", bomb: card });
        next.secret.held = card;
        next.public.phase = "heck";
        return;
      }
      case "armageddon":
        next.secret.duel = shuffle(next.public.playmat, randomInt);
        next.public.playmat = [];
        next.public.phase = "duel-place";
        return;
      default:
        fail("Kartu ini tidak punya efek.");
    }
  });
}

/** "Minta Jatah": the target picks the card. */
export function giveCard(state: GameState, playerId: string, cardId: string): GameState {
  requirePhase(state, "favor");
  const { actorId, targetId } = state.public.pending!;
  if (playerId !== targetId) fail("Bukan kamu yang diminta memberi kartu.");
  return update(state, (next) => {
    next.secret.hands[actorId]!.push(removeFromHand(next, playerId, cardId));
    backToTurn(next);
  });
}

/** "Susun 3": `cardIds` is the new order of the peeked cards, top first. */
export function reorderTop(state: GameState, playerId: string, cardIds: readonly string[]): GameState {
  requirePhase(state, "alter");
  if (state.public.pending!.actorId !== playerId) fail("Bukan giliranmu menyusun kartu.");
  const seen = state.secret.peek!.cards;
  if (cardIds.length !== seen.length || new Set(cardIds).size !== seen.length) fail("Susunan harus memuat tiap kartu sekali.");
  const ordered = cardIds.map((id) => seen.find((card) => card.id === id) ?? fail("Kartu itu tidak termasuk yang diintip."));
  return update(state, (next) => {
    setDrawPile(next, [...ordered, ...next.secret.drawPile.slice(ordered.length)]);
    next.secret.peek = { playerId, cards: ordered };
    backToTurn(next);
  });
}

/** "Gali Bawah": keep the card or put it on top; either way the turn ends. */
export function placeHeld(state: GameState, playerId: string, choice: "keep" | "top"): GameState {
  requirePhase(state, "heck");
  if (state.public.pending!.actorId !== playerId) fail("Bukan giliranmu memilih.");
  if (choice !== "keep" && choice !== "top") fail("Pilihan tidak dikenal.");
  return update(state, (next) => {
    const card = next.secret.held!;
    next.secret.held = null;
    if (choice === "keep") next.secret.hands[playerId]!.push(card);
    else setDrawPile(next, [card, ...next.secret.drawPile]);
    endTurn(next);
  });
}

/** "Adu Jimat", step 1: the actor has seen both charms and chooses which one stays in front of them. */
export function placeCharms(state: GameState, playerId: string, keep: Charm): GameState {
  requirePhase(state, "duel-place");
  if (state.public.pending!.actorId !== playerId) fail("Bukan giliranmu meletakkan jimat.");
  if (keep !== "gold-charm" && keep !== "burnt-charm") fail("Pilihan tidak dikenal.");
  return update(state, (next) => {
    next.secret.duel.sort((a) => (a.type === keep ? -1 : 1));
    next.public.phase = "duel-swap";
  });
}

/** "Adu Jimat", step 2: the target keeps or swaps without looking, then both charms are revealed. */
export function answerDuel(state: GameState, playerId: string, swap: boolean): GameState {
  requirePhase(state, "duel-swap");
  const { actorId, targetId } = state.public.pending!;
  if (playerId !== targetId) fail("Bukan kamu lawan adu ini.");
  return update(state, (next) => {
    const [actorCard, targetCard] = swap ? [next.secret.duel[1]!, next.secret.duel[0]!] : [next.secret.duel[0]!, next.secret.duel[1]!];
    next.secret.duel = [];
    const actorHasGold = actorCard.type === "gold-charm";
    const goldHolderId = actorHasGold ? actorId : playerId;
    const burntHolderId = actorHasGold ? playerId : actorId;
    next.secret.hands[goldHolderId]!.push(actorHasGold ? actorCard : targetCard);
    next.public.playmat.push(actorHasGold ? targetCard : actorCard);
    next.public.lastDuel = { actorId, targetId: playerId, goldHolderId, burntHolderId };
    endanger(next, { playerId: burntHolderId, source: "burnt-charm" });
  });
}

/** Spends "Siram" (or the gold charm). A bomb then has to be put back; the burnt charm ends the duel turn. */
export function defuse(state: GameState, playerId: string, cardId: string): GameState {
  requirePhase(state, "defuse");
  if (state.public.danger!.playerId !== playerId) fail("Bukan kamu yang terancam.");
  const { type } = findInHand(state, playerId, cardId);
  if (type !== "defuse" && type !== "gold-charm") fail("Kartu itu tidak bisa memadamkan.");
  return update(state, (next) => {
    spend(next, removeFromHand(next, playerId, cardId));
    if (next.public.danger!.source === "bomb") next.public.phase = "reinsert";
    else endTurn(next);
  });
}

/** Declines to defuse. */
export function giveUp(state: GameState, playerId: string): GameState {
  requirePhase(state, "defuse");
  if (state.public.danger!.playerId !== playerId) fail("Bukan kamu yang terancam.");
  return update(state, lose);
}

/** Puts the defused bomb back into gap `position`: 0 is the top, `drawPileCount` the bottom. */
export function reinsertBomb(state: GameState, playerId: string, position: number): GameState {
  requirePhase(state, "reinsert");
  const danger = state.public.danger!;
  if (danger.source !== "bomb" || danger.playerId !== playerId) fail("Bukan kamu yang menyelipkan petasan.");
  if (!Number.isInteger(position) || position < 0 || position > state.secret.drawPile.length) fail("Posisi tidak sah.");
  return update(state, (next) => {
    setDrawPile(next, next.secret.drawPile.toSpliced(position, 0, danger.bomb));
    endTurn(next);
  });
}
