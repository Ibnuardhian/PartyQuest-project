/**
 * Pure Release 1 engine. Every operation clones the state, so a rejected action (RuleError) changes nothing.
 * `public` is safe to show to everyone; `secret` holds hands, draw pile order (index 0 = top), peeks, and an
 * unconfirmed play. A pair steals in phase "pick": the victim's hand is shuffled, then the thief names a position.
 *
 * Time is injected (`now`, ms). Every decision gets a fresh deadline, except that choosing a target runs on the
 * turn's own clock; an action at or after the deadline is rejected and `advance` applies the timeout instead. A play opens the Nope window (phase "pending") whatever anyone holds,
 * and runs when the window expires.
 *
 * Streaking pack: an Exploding Cat may sit in a hand next to the Streaking Cat. Every step ends with `settle`, which
 * blows it up once nothing protects it any more. A cursed player's hand is shuffled, and they name face-down cards by
 * position (`blindId`).
 */

import { CARDS, copiesIn, type Card, type CardType, type ProfileId } from "../cards";
import { mayTargetSelf, comboOf, deal, peekSize, RuleError, shuffle, timers, type Combo, type RandomInt, type Settings } from "../rules";

export type Phase = "turn" | "target" | "pending" | "pick" | "favor" | "alter" | "heck" | "duel-place" | "duel-swap" | "defuse" | "reinsert" | "garbage" | "bury" | "game-over";
export type Charm = "gold-charm" | "burnt-charm";

export interface PublicPlayer {
  id: string;
  alive: boolean;
  handCount: number;
  /** The Exploding or Imploding Cat that eliminated this player. */
  bomb: Card | null;
  /** "Curse of the Cat Butt": this player does not see their own cards. */
  cursed?: boolean;
  /** A Barking Kitten waiting face up in front of this player. */
  barking?: Card | null;
  /** "I'll Take That" lying in front of this player: their next drawn card goes to `by`. */
  takeThat?: { by: string; card: Card } | null;
}

/** What a play still needs to say: who, which card name (triple), which discarded card (five different). */
export interface Choice {
  targetId?: string;
  named?: CardType;
  discardId?: string;
}

export interface Pending {
  /** Log number of the play; a Nope names it, so an answer never lands on a later play. */
  id: number;
  actorId: string;
  /** What the played card counts as (differs from the card for the gold charm); null for a combo. */
  type: CardType | null;
  combo: Combo | null;
  targetId: string | null;
  named: CardType | null;
  discardId: string | null;
  /** Odd means cancelled. */
  nopes: number;
  lastNoperId: string | null;
}

export type LogKind =
  | "play" | "nope" | "cancelled" | "timeout" | "auto-defuse" | "no-card"
  /** A card changed hands (`give`: chosen by the giver, `take`: stolen, asked for, or picked from the discard pile). */
  | "give" | "take"
  /** The Imploding Cat: drawn face down, put back face up, drawn face up. */
  | "imploding" | "reinsert-imploding" | "imploded"
  | "draw" | "bomb" | "defuse" | "reinsert" | "keep" | "put-top" | "duel" | "out" | "win"
  /** Streaking pack: a held Cat went off, a cursed player turned a card over, and the new cards' effects. */
  | "explode" | "flip" | "mark" | "curse" | "lift" | "garbage" | "catomic" | "cats-back"
  /** A Skip or Reverse left its player with turns still owed (`count`). */
  | "owes"
  /** Barking pack. `bark`: a Kitten waits face up; `barked`: its partner was found (`targetId` is in danger). */
  | "bark" | "barked" | "bury" | "share" | "crown" | "stash" | "take-that" | "potluck";

/** Public record of the game, newest last. Never names a hidden card or a position in the draw pile. */
export interface LogEvent {
  seq: number;
  kind: LogKind;
  playerId: string;
  /** The phase that timed out. */
  phase?: Phase;
  targetId?: string;
  /** Only cards everyone has seen: played, defused with, asked for by name, or taken from the discard pile. */
  cards?: CardType[];
  /** What a gold charm was played as. */
  as?: CardType;
  /** The card name asked for by a triple. */
  named?: CardType;
  /** Exploding Cats "Catomic Bomb" put on top. */
  count?: number;
}

export interface PublicState {
  profile: ProfileId;
  /** The Imploding pack is in this game (absent in rounds stored before it existed, like `direction`). */
  imploding: boolean;
  /** The Streaking pack is in this game (absent in older rounds). */
  streaking?: boolean;
  /** The Barking pack is in this game (absent in older rounds). */
  barking?: boolean;
  /** "Tower of Power": who wears the crown and how many Stash cards are left. */
  stash?: { ownerId: string | null; count: number };
  /** Phase "garbage" (also "Potluck"): who still has to choose. */
  garbage?: { waiting: string[] } | null;
  /** 1: turns run down the seat list; -1: up it (Reverse). */
  direction: 1 | -1;
  /** The Imploding Cat is in the draw pile face up. */
  implodingFaceUp: boolean;
  /** ...and on top of it, where everyone can see it. */
  implodingOnTop: boolean;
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
  /** The play waiting for Nope or being resolved. */
  pending: Pending | null;
  /** Who has to defuse or be eliminated, and why. `fromHand`: a held Cat went off, so no turn ends with it. */
  /** `handed`: the Cat arrived through "I'll Take That". */
  danger: { playerId: string; source: "bomb"; bomb: Card; fromHand?: boolean; handed?: boolean } | { playerId: string; source: "burnt-charm" } | { playerId: string; source: "barking"; byId: string } | null;
  /** What is still known of the top cards "Reveal the Future" showed everyone: drawing takes them off one by one. */
  revealed: Card[];
  /** The latest "Reveal the Future", titles only, so every screen can announce it once (absent in older rounds). */
  lastReveal?: { seq: number; cards: CardType[] } | null;
  /** Outcome of the latest Armageddon; both charms are face up by then. */
  lastDuel: { actorId: string; targetId: string; goldHolderId: string; burntHolderId: string; swapped: boolean } | null;
  winnerId: string | null;
  settings: { nopeMs: number; turnMs: number };
  /** When the current decision expires; null once the game is over. */
  deadline: number | null;
  log: LogEvent[];
}

/** The latest card that reached a hand without its owner choosing it blind: told to that player only. */
export interface Receipt {
  /** Log number of the event, so a phone shows each receipt once. */
  seq: number;
  card: Card;
  how: "draw" | "favor" | "steal" | "discard" | "take-that";
  /** Who it came from (favor and steal). */
  fromId?: string;
}

/** The latest card another player took from a hand (Favor or a steal): told to the one who lost it only. */
export interface Loss {
  /** Log number of the event, so a phone shows each loss once. */
  seq: number;
  card: Card;
  how: "favor" | "steal" | "garbage" | "take-that";
  byId: string;
}

export interface SecretState {
  /** The "Tidak" answers to one window; kept here because only a Nope holder can give one. */
  passed?: { playId: number; nopes: number; ids: string[] };
  /** Per player; `received` and `lost` are absent in rounds stored before they were recorded. */
  received?: Record<string, Receipt>;
  lost?: Record<string, Loss>;
  hands: Record<string, Card[]>;
  drawPile: Card[];
  /** A play waiting for its target; the cards stay in the hand until it is chosen. */
  staged: { actorId: string; cardIds: string[]; type: CardType | null; combo: Combo | null; aim?: boolean } | null;
  /** Barking pack: the cards under the crown. */
  stash?: Card[];
  /** What one player currently knows of the top of the pile ("See the Future", "Alter the Future"). */
  peek: { playerId: string; cards: Card[]; sharedWith?: string } | null;
  /** The card taken by "Raising Heck" or "Bury", not yet put anywhere. */
  held: Card | null;
  /** The two charms during a duel: actor's card first, target's second. */
  duel: Card[];
  /** Out of the game: unused box cards and eliminated hands. */
  removed: Card[];
  /** Exploding Cats a cursed player turned over that have not gone off yet. */
  fuse?: Array<{ playerId: string; card: Card }>;
  /** "Garbage Collection" choices so far: card id by player. */
  garbage?: Record<string, string>;
  /** Decides where a Cat that leaves with an eliminated player is slipped back. */
  salt?: number;
  /** Counts the changes to a hand's positions, so an old face-down id is refused. */
  rev?: Record<string, number>;
}

export interface GameState {
  public: PublicState;
  secret: SecretState;
}

function fail(message: string): never {
  throw new RuleError(message);
}

export function createGame(profile: ProfileId, playerIds: readonly string[], randomInt: RandomInt, now: number, settings: Settings = {}): GameState {
  const clock = timers(settings);
  if (new Set(playerIds).size !== playerIds.length) fail("Pemain ganda.");
  const imploding = settings.imploding === true;
  const streaking = settings.streaking === true;
  const barking = settings.barking === true;
  const { hands, drawPile, playmat, removed, stash } = deal(profile, playerIds.length, randomInt, imploding, streaking, barking);
  const seats = shuffle(playerIds, randomInt);
  return {
    public: {
      profile,
      imploding,
      streaking,
      barking,
      stash: { ownerId: null, count: stash.length },
      garbage: null,
      direction: 1,
      implodingFaceUp: false,
      implodingOnTop: false,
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
      lastReveal: null,
      lastDuel: null,
      winnerId: null,
      settings: clock,
      deadline: now + clock.turnMs,
      log: [],
    },
    secret: { staged: null, hands: Object.fromEntries(seats.map((id, index) => [id, hands[index]!])), drawPile, peek: null, held: null, duel: [], removed, stash, salt: randomInt(2 ** 31) },
  };
}

export function currentPlayerId(state: GameState): string {
  return state.public.players[state.public.currentPlayerIndex]!.id;
}

/** Re-derives what the public state says about the hands and the draw pile. */
export function syncTable({ public: table, secret }: GameState) {
  table.drawPileCount = secret.drawPile.length;
  for (const player of table.players) player.handCount = secret.hands[player.id]!.length;
  table.implodingFaceUp = secret.drawPile.some((card) => card.faceUp);
  table.implodingOnTop = secret.drawPile[0]?.faceUp === true;
  if (table.stash) table.stash.count = secret.stash?.length ?? 0;
}

/** Runs `change` on a copy, re-derives the public counts, and sets the next deadline. */
function step(state: GameState, now: number, change: (next: GameState) => void): GameState {
  const next = structuredClone(state);
  change(next);
  const table = next.public;
  settle(next);
  syncTable(next);
  // Choosing a target runs on the turn's clock, or a play left unfinished would restart the turn forever.
  if (table.phase === "target" || (state.public.phase === "target" && table.phase === "turn")) return next;
  // Everybody chooses at once on one clock.
  if (table.phase === "garbage" && state.public.phase === "garbage") return next;
  table.deadline = table.phase === "game-over" ? null : now + (table.phase === "pending" ? table.settings.nopeMs : table.settings.turnMs);
  return next;
}

/** A player's action: refused once the deadline has passed. */
function update(state: GameState, now: number, change: (next: GameState) => void): GameState {
  if (state.public.deadline !== null && now >= state.public.deadline) fail("Waktu sudah habis.");
  return step(state, now, change);
}

function log(state: GameState, kind: LogKind, playerId: string, extra: Omit<LogEvent, "seq" | "kind" | "playerId"> = {}): number {
  const seq = (state.public.log.at(-1)?.seq ?? 0) + 1;
  state.public.log = [...state.public.log.slice(-49), { seq, kind, playerId, ...extra }];
  return seq;
}

function noteReceipt(state: GameState, playerId: string, receipt: Receipt) {
  state.secret.received = { ...state.secret.received, [playerId]: receipt };
}

/** A card went from one hand to another: the taker is told which, and so is the loser unless `tellLoser` is off. */
function noteTaking(state: GameState, seq: number, card: Card, how: "favor" | "steal", fromId: string, toId: string, tellLoser: boolean) {
  noteReceipt(state, toId, { seq, card, how, fromId });
  if (tellLoser) state.secret.lost = { ...state.secret.lost, [fromId]: { seq, card, how, byId: toId } };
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

/** A card leaving a hand loses its mark. */
function removeFromHand(state: GameState, playerId: string, cardId: string): Card {
  const card = findInHand(state, playerId, cardId);
  state.secret.hands[playerId] = state.secret.hands[playerId]!.filter((other) => other.id !== cardId);
  delete card.marked;
  moved(state, playerId);
  return card;
}

/** The positions in this hand are no longer what they were. */
function moved(state: GameState, playerId: string) {
  state.secret.rev = { ...state.secret.rev, [playerId]: (state.secret.rev?.[playerId] ?? 0) + 1 };
}

function shuffleHand(state: GameState, playerId: string, randomInt: RandomInt) {
  state.secret.hands[playerId] = shuffle(state.secret.hands[playerId]!, randomInt);
  moved(state, playerId);
}

const seatOf = (state: GameState, playerId: string) => state.public.players.find((player) => player.id === playerId)!;
export const isCursed = (state: GameState, playerId: string) => !!state.public.players.find((player) => player.id === playerId)?.cursed;

/**
 * How a cursed player names the face-down card at `index` of their (shuffled) hand, so that an id seen before the
 * curse gives nothing away. It stops working once the positions change.
 */
export const blindId = ({ secret }: GameState, playerId: string, index: number) => `x${secret.rev?.[playerId] ?? 0}-${index}`;

/** The hand card a player means by `cardId`: its id, or a face-down position while cursed. */
function named(state: GameState, playerId: string, cardId: string): Card {
  if (!isCursed(state, playerId)) return findInHand(state, playerId, cardId);
  const card = state.secret.hands[playerId]?.find((_, index) => blindId(state, playerId, index) === cardId);
  return card ?? fail("Kartu itu tidak ada di tanganmu.");
}

/** A successful draw ends a curse. */
function lift(state: GameState, playerId: string) {
  const player = seatOf(state, playerId);
  if (!player.cursed) return;
  player.cursed = false;
  log(state, "lift", playerId);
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

/** The next living seat after `from` in the direction of play; `from` itself when nobody else is left. */
export function seatAfter(players: readonly PublicPlayer[], from: number, direction: 1 | -1 = 1): number {
  for (let step = 1; step <= players.length; step += 1) {
    const index = (from + step * direction + players.length) % players.length;
    if (players[index]!.alive) return index;
  }
  return from;
}

const nextAliveIndex = ({ public: table }: GameState) => seatAfter(table.players, table.currentPlayerIndex, table.direction);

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

function dropBarking(state: GameState, player: PublicPlayer) {
  if (player.barking) state.public.discardPile.push(player.barking);
  player.barking = null;
}

function dropTakeThat(state: GameState, player: PublicPlayer) {
  if (player.takeThat) state.public.discardPile.push(player.takeThat.card);
  player.takeThat = null;
}

function eliminate(state: GameState, playerId: string) {
  const player = state.public.players.find((other) => other.id === playerId)!;
  player.alive = false;
  player.cursed = false;
  log(state, "out", playerId);
  if (state.public.danger?.source === "bomb") player.bomb = state.public.danger.bomb;
  dropBarking(state, player);
  for (const other of state.public.players) if (other === player || other.takeThat?.by === playerId) dropTakeThat(state, other);
  // The Stash leaves the round with its wearer.
  if (state.public.stash?.ownerId === playerId) {
    state.secret.removed.push(...(state.secret.stash ?? []));
    state.secret.stash = [];
    state.public.stash.ownerId = null;
  }
  const fused = (state.secret.fuse ?? []).filter((item) => item.playerId === playerId).map((item) => item.card);
  state.secret.fuse = (state.secret.fuse ?? []).filter((item) => item.playerId !== playerId);
  const cats: Card[] = [];
  for (const card of [...state.secret.hands[playerId]!, ...fused]) {
    delete card.marked;
    if (card.type === "bomb") cats.push(card);
    else (card.type === "gold-charm" ? state.public.playmat : state.secret.removed).push(card);
  }
  state.secret.hands[playerId] = [];
  if (cats.length > 0) returnCats(state, playerId, cats);
  if (state.secret.peek?.playerId === playerId) state.secret.peek = null;
}

/** A place among `places` nobody can predict, for the moves that are given no random source. */
function secretPlace(state: GameState, key: string, places: number): number {
  let hash = 2166136261;
  for (const char of `${state.secret.salt}|${key}`) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  // Final mixing, so near-equal keys do not land next to each other.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  return ((hash ^ (hash >>> 16)) >>> 0) % places;
}

/** A card arriving in a hand; a cursed player must not know where it landed. */
function slip(state: GameState, playerId: string, card: Card, seq: number) {
  const hand = state.secret.hands[playerId]!;
  if (!isCursed(state, playerId)) return void hand.push(card);
  hand.splice(secretPlace(state, `${seq}|${card.id}`, hand.length + 1), 0, card);
  moved(state, playerId);
}

/**
 * Only the Cat that eliminated a player leaves the game. Any other they still had goes back into the pile, or the
 * pile could run out of cards with several players alive.
 */
function returnCats(state: GameState, playerId: string, cats: Card[]) {
  const pile = [...state.secret.drawPile];
  const seq = state.public.log.at(-1)?.seq ?? 0;
  for (const card of cats) pile.splice(secretPlace(state, `${seq}|${card.id}`, pile.length + 1), 0, card);
  setDrawPile(state, pile);
  log(state, "cats-back", playerId);
}

/** After a held Cat went off nobody's turn has ended: the current player carries on. */
function resumeTurn(state: GameState) {
  state.public.danger = null;
  backToTurn(state);
}

/** A danger that is not the end of anybody's turn: a held or handed Cat, or a Barking Kitten. */
const fromHand = ({ public: { danger } }: GameState) => danger?.source === "barking" || (danger?.source === "bomb" && danger.fromHand === true);

/** The player in danger is gone: finish the game, or move on. Their owed turns are lost. */
function lose(state: GameState) {
  const { playerId } = state.public.danger!;
  const held = fromHand(state);
  eliminate(state, playerId);
  const alive = state.public.players.filter((player) => player.alive);
  if (alive.length === 1) {
    Object.assign(state.public, { phase: "game-over", pending: null, danger: null, winnerId: alive[0]!.id });
    state.secret.peek = null;
    log(state, "win", alive[0]!.id);
  } else if (playerId === currentPlayerId(state)) passTurn(state, nextAliveIndex(state), 1, false);
  else if (held) resumeTurn(state);
  else endTurn(state);
}

/** Blows up, one at a time, every Cat that was turned over or that lies in a hand without a Streaking Cat. */
function settle(state: GameState) {
  while (state.public.phase === "turn") {
    const fused = state.secret.fuse?.shift();
    let next = fused;
    if (!next) {
      for (const player of state.public.players) {
        const hand = state.secret.hands[player.id]!;
        const bombs = hand.filter((card) => card.type === "bomb");
        // The Streaking Cat covers exactly one.
        if (player.alive && bombs.length > (hand.some((card) => card.type === "streaking") ? 1 : 0)) {
          next = { playerId: player.id, card: removeFromHand(state, player.id, bombs[0]!.id) };
          break;
        }
      }
    }
    if (!next) return;
    log(state, "explode", next.playerId);
    endanger(state, { playerId: next.playerId, source: "bomb", bomb: next.card, fromHand: true });
  }
}

function canDefuse(state: GameState, playerId: string) {
  return state.secret.hands[playerId]!.some((card) => card.type === "defuse" || card.type === "gold-charm");
}

/** Opens the defuse choice, or eliminates at once when there is nothing to choose. */
function endanger(state: GameState, danger: NonNullable<PublicState["danger"]>) {
  state.public.danger = danger;
  state.public.pending = null;
  state.public.phase = "defuse";
  if (danger.source === "bomb" && !danger.fromHand) log(state, "bomb", danger.playerId);
  if (!canDefuse(state, danger.playerId)) lose(state);
}

/** The Streaking Cat covers one Exploding Cat, and this hand holds none yet. */
const covers = (hand: readonly Card[]) => hand.some((card) => card.type === "streaking") && !hand.some((card) => card.type === "bomb");

/** "I'll Take That": the card drawn by `from` goes to `to`, and the drawer's turn is over. */
function handOver(state: GameState, from: string, to: string, card: Card) {
  const seq = log(state, "take-that", to, { targetId: from });
  state.secret.lost = { ...state.secret.lost, [from]: { seq, card, how: "take-that", byId: to } };
  lift(state, from);
  endTurn(state);
  const hand = state.secret.hands[to]!;
  if (card.type === "bomb" && !covers(hand)) return endanger(state, { playerId: to, source: "bomb", bomb: card, fromHand: true, handed: true });
  slip(state, to, card, seq);
  noteReceipt(state, to, { seq, card, how: "take-that", fromId: from });
}

/** A card has just left the draw pile for `playerId`'s turn. */
function receive(state: GameState, playerId: string, card: Card) {
  const trap = seatOf(state, playerId).takeThat;
  if (trap) {
    dropTakeThat(state, seatOf(state, playerId));
    // The Imploding Cat cannot be handed over: the one who drew it deals with it.
    if (card.type !== "imploding") return handOver(state, playerId, trap.by, card);
  }
  // With the Streaking Cat and no Cat held yet, it is kept: to the table this is any other draw.
  const hand = state.secret.hands[playerId]!;
  const hides = card.type === "bomb" && covers(hand);
  if (card.type === "bomb" && !hides) return endanger(state, { playerId, source: "bomb", bomb: card });
  if (card.type === "imploding") {
    // No Defuse and no Nope: face up it eliminates at once, face down it only has to be put back.
    state.public.danger = { playerId, source: "bomb", bomb: card };
    state.public.pending = null;
    log(state, card.faceUp ? "imploded" : "imploding", playerId);
    if (card.faceUp) return lose(state);
    lift(state, playerId);
    state.public.phase = "reinsert";
    return;
  }
  state.secret.hands[playerId]!.push(card);
  noteReceipt(state, playerId, { seq: log(state, "draw", playerId), card, how: "draw" });
  lift(state, playerId);
  endTurn(state);
}

function takeTop(state: GameState): Card {
  const [card, ...rest] = state.secret.drawPile;
  if (!card) fail("Tumpukan tarik kosong.");
  // Everyone saw what lay under the card just taken; after "Share the Future" its two players did.
  const { revealed } = state.public;
  const { peek } = state.secret;
  setDrawPile(state, rest);
  state.public.revealed = revealed.slice(1);
  if (peek?.sharedWith && peek.cards.length > 1) state.secret.peek = { ...peek, cards: peek.cards.slice(1) };
  return card;
}

function takeBottom(state: GameState): Card {
  const card = state.secret.drawPile.at(-1) ?? fail("Tumpukan tarik kosong.");
  setDrawPile(state, state.secret.drawPile.slice(0, -1));
  return card;
}

/** Ends the turn by drawing the top card. */
export function drawCard(state: GameState, playerId: string, now: number): GameState {
  requireTurn(state, playerId);
  return update(state, now, (next) => receive(next, playerId, takeTop(next)));
}

/** Types the gold charm can be played as: the profile's turn cards. "Armageddon" needs the charm on the playmat. */
export function charmChoices(profile: ProfileId): CardType[] {
  return (Object.keys(CARDS) as CardType[]).filter((type) => CARDS[type].timing === "turn" && type !== "armageddon" && copiesIn(profile, type) > 0);
}

type Staged = NonNullable<SecretState["staged"]>;

/** Which choices a play has to name; the screen asks for exactly these. */
export function choicesNeeded({ type, combo, aim }: Pick<Staged, "type" | "combo" | "aim">): (keyof Choice)[] {
  // Two Barking Kittens at once name their victim.
  if (aim) return ["targetId"];
  if (combo === "five") return ["discardId"];
  if (combo === "triple") return ["targetId", "named"];
  return combo === "pair" || CARDS[type!].needsTarget ? ["targetId"] : [];
}

/** Puts the cards on the discard pile and opens the Nope window. */
function commit(state: GameState, staged: Staged, choice: Choice) {
  const { actorId, cardIds, type, combo } = staged;
  const wanted = choicesNeeded(staged);
  if ((["targetId", "named", "discardId"] as const).some((key) => (choice[key] !== undefined) !== wanted.includes(key))) fail("Pilihan tidak lengkap atau tidak dipakai.");
  const self = choice.targetId === actorId && mayTargetSelf(type, state.public.profile);
  const targetId = choice.targetId === undefined ? null : self ? actorId : requireOpponent(state, actorId, choice.targetId);
  if ((type === "favor" || combo) && targetId && state.secret.hands[targetId]!.length === 0 && !guarded(state, targetId)) fail("Pemain itu tidak punya kartu.");
  if (type === "take-that" && targetId && seatOf(state, targetId).takeThat) fail("Sudah ada I'll Take That di depan pemain itu.");
  if (type === "mark" && targetId && !state.secret.hands[targetId]!.some((card) => !card.marked)) fail("Tidak ada kartu pemain itu yang bisa ditandai.");
  const { named: asked, discardId } = choice;
  if (asked !== undefined && (asked === "bomb" || asked === "imploding" || asked === "burnt-charm" || !CARDS[asked] || copiesIn(state.public.profile, asked, state.public.imploding, state.public.streaking, state.public.barking) === 0)) fail("Kartu itu tidak bisa diminta.");
  if (discardId !== undefined && !state.public.discardPile.some((card) => card.id === discardId)) fail("Kartu itu tidak ada di tumpukan buang.");
  const played = cardIds.map((cardId) => removeFromHand(state, actorId, cardId));
  // A lone Barking Kitten may stay face up instead: `bark` decides where it goes.
  if (type !== "barking") for (const card of played) spend(state, card);
  else state.public.discardPile.push(...played);
  state.secret.staged = null;
  const id = log(state, "play", actorId, {
    cards: played.map((card) => card.type),
    ...(type && type !== played[0]!.type && { as: type }),
    ...(targetId && { targetId }),
    ...(asked && { named: asked }),
  });
  // No Nope can answer a Barking Kitten, so it runs at once.
  if (type === "barking") return bark(state, actorId, targetId);
  state.public.pending = { id, actorId, type, combo, targetId, named: asked ?? null, discardId: discardId ?? null, nopes: 0, lastNoperId: null };
  state.public.phase = "pending";
}

/** The other Barking Kitten is found: whoever holds it, or lies under it, is in danger; both cards are spent. */
function bark(state: GameState, actorId: string, aimedAt: string | null) {
  backToTurn(state);
  const actor = seatOf(state, actorId);
  let targetId = aimedAt;
  if (aimedAt) dropBarking(state, actor);
  else {
    for (const player of state.public.players) {
      if (player.id === actorId || !player.alive) continue;
      const held = state.secret.hands[player.id]!.find((card) => card.type === "barking");
      if (player.barking) dropBarking(state, player);
      else if (held) spend(state, removeFromHand(state, player.id, held.id));
      else continue;
      targetId = player.id;
      break;
    }
  }
  if (targetId) {
    log(state, "barked", actorId, { targetId });
    return endanger(state, { playerId: targetId, source: "barking", byId: actorId });
  }
  // The partner can still turn up: the Kitten waits face up. Otherwise it did nothing and stays discarded.
  if ([...state.secret.drawPile, ...(state.secret.stash ?? [])].some((card) => card.type === "barking")) {
    actor.barking = state.public.discardPile.pop()!;
    log(state, "bark", actorId);
  }
}

/** Commits a play, or waits in phase "target" when the choice has not been made yet. */
function stage(state: GameState, staged: Staged, choice: Choice) {
  const { type, combo } = staged;
  if (type === "armageddon" && state.public.playmat.length < 2) fail("Godcat dan Devilcat harus ada di alas.");
  if (Object.values(choice).some((value) => value !== undefined) || choicesNeeded(staged).length === 0) return commit(state, staged, choice);
  if (combo === "five" && state.public.discardPile.length === 0) fail("Tumpukan buang masih kosong.");
  if (combo !== "five" && !someoneToPick(state, staged)) fail("Tidak ada pemain yang bisa dipilih.");
  state.secret.staged = staged;
  state.public.phase = "target";
}

const guarded = (state: GameState, playerId: string) => state.public.stash?.ownerId === playerId && (state.secret.stash?.length ?? 0) > 0;

function someoneToPick(state: GameState, { actorId, type, combo }: Staged) {
  return state.public.players.some((player) => {
    const hand = state.secret.hands[player.id]!;
    if (!player.alive || player.id === actorId) return false;
    if (type === "mark") return hand.some((card) => !card.marked);
    if (type === "take-that") return !player.takeThat;
    return !(type === "favor" || combo) || hand.length > 0 || guarded(state, player.id);
  });
}

/** A cursed player turns a card over: it does nothing, but a Cat goes off and a Streaking Cat stops protecting. */
function flip(state: GameState, playerId: string, card: Card) {
  removeFromHand(state, playerId, card.id);
  if (card.type === "bomb") state.secret.fuse = [...(state.secret.fuse ?? []), { playerId, card }];
  else spend(state, card);
  log(state, "flip", playerId, { cards: [card.type] });
}

/** A cursed player's turn card is played if it can be, and wasted otherwise. */
function playBlind(state: GameState, playerId: string, card: Card) {
  const staged = card.type === "barking" ? barkingPlay(state, playerId, card) : { actorId: playerId, cardIds: [card.id], type: card.type, combo: null };
  const plays = (CARDS[card.type].timing === "turn" || card.type === "alter-now") && !blocked(state, playerId, card.type) && (choicesNeeded(staged).length === 0 || someoneToPick(state, staged));
  if (plays) stage(state, staged, {});
  else flip(state, playerId, card);
}

/** Both Kittens (one of them may already lie face up) are played together at a chosen player. */
function barkingPlay(state: GameState, playerId: string, card: Card): Staged {
  const other = state.secret.hands[playerId]!.find((held) => held.type === "barking" && held.id !== card.id);
  const aim = !!other || !!seatOf(state, playerId).barking;
  return { actorId: playerId, cardIds: other ? [card.id, other.id] : [card.id], type: "barking", combo: null, ...(aim && { aim }) };
}

/** Why a card cannot be played right now, or null. */
function blocked(state: GameState, playerId: string, type: CardType): string | null {
  if (type === "bury" && seatOf(state, playerId).takeThat) return "Ada I'll Take That di depanmu: Bury tidak bisa dimainkan.";
  if (type === "tower" && (state.public.stash?.ownerId || !state.secret.stash?.length)) return "Mahkota sudah dipakai.";
  return null;
}

export function playCard(state: GameState, playerId: string, cardId: string, options: Choice & { as?: CardType }, now: number): GameState {
  // "Alter the Future Now" is also played on someone else's turn, but never in the middle of another action.
  const offTurn = !isCursed(state, playerId) && state.secret.hands[playerId]?.some((held) => held.id === cardId && held.type === "alter-now");
  if (offTurn) {
    requirePhase(state, "turn");
    if (!seatOf(state, playerId).alive) fail("Kamu sudah gugur.");
  } else requireTurn(state, playerId);
  const card = named(state, playerId, cardId);
  const { as, ...choice } = options;
  let type = card.type;
  if (isCursed(state, playerId)) {
    if (as || Object.values(choice).some((value) => value !== undefined)) fail("Kartu tertutup dimainkan tanpa pilihan.");
    return update(state, now, (next) => playBlind(next, playerId, named(next, playerId, cardId)));
  }
  if (card.type === "gold-charm") {
    if (!as || !charmChoices(state.public.profile).includes(as)) fail("Pilih kartu yang ditiru Godcat.");
    type = as;
  } else {
    if (as) fail("Hanya Godcat yang bisa meniru kartu lain.");
    if (CARDS[type].timing !== "turn" && type !== "alter-now") fail("Kartu ini tidak bisa dimainkan sendiri.");
  }
  const reason = blocked(state, playerId, type!);
  if (reason) fail(reason);
  if (type === "barking") return update(state, now, (next) => stage(next, barkingPlay(next, playerId, card), choice));
  return update(state, now, (next) => stage(next, { actorId: playerId, cardIds: [card.id], type, combo: null }, choice));
}

/** Two or three of a title, or five different titles. */
export function playCombo(state: GameState, playerId: string, cardIds: readonly string[], choice: Choice, now: number): GameState {
  requireTurn(state, playerId);
  if (isCursed(state, playerId)) fail("Kamu terkutuk: mainkan satu kartu tertutup.");
  if (new Set(cardIds).size !== cardIds.length) fail("Kartu yang sama dipilih dua kali.");
  const combo = comboOf(cardIds.map((id) => findInHand(state, playerId, id).type)) ?? fail("Kartu ini tidak membentuk kombo.");
  return update(state, now, (next) => stage(next, { actorId: playerId, cardIds: [...cardIds], type: null, combo }, choice));
}

/** Completes a play that is waiting in phase "target". */
export function chooseTarget(state: GameState, playerId: string, choice: Choice, now: number): GameState {
  requirePhase(state, "target");
  if (state.secret.staged!.actorId !== playerId) fail("Bukan giliranmu memilih.");
  return update(state, now, (next) => commit(next, next.secret.staged!, choice));
}

/** Any living player holding a Nope may answer the play, or the latest Nope, while the window is open. */
export function playNope(state: GameState, playerId: string, cardId: string, now: number): GameState {
  requirePhase(state, "pending");
  const { actorId, lastNoperId } = state.public.pending!;
  const card = named(state, playerId, cardId);
  const cursed = isCursed(state, playerId);
  if (!cursed && card.type !== "nope") fail("Itu bukan kartu Nope.");
  if (cursed && !seatOf(state, playerId).alive) fail("Kamu sudah gugur.");
  if (playerId === (lastNoperId ?? actorId)) fail("Tidak bisa menjawab kartumu sendiri.");
  if (hasPassed(state, playerId)) fail("Kamu sudah menjawab Tidak.");
  return update(state, now, (next) => {
    // A cursed player's guess that is not a Nope is simply lost.
    if (card.type !== "nope") return flip(next, playerId, named(next, playerId, cardId));
    spend(next, removeFromHand(next, playerId, card.id));
    next.public.pending!.nopes += 1;
    next.public.pending!.lastNoperId = playerId;
    log(next, "nope", playerId);
  });
}

/** Who has said "Tidak" to the window as it stands now: a new play or a new Nope starts again. */
export function hasPassed({ public: { pending }, secret }: GameState, playerId: string): boolean {
  const passed = secret.passed;
  return !!pending && passed?.playId === pending.id && passed.nopes === pending.nopes && passed.ids.includes(playerId);
}

/** Who is still asked: a living holder of a Nope (or of face-down cards, while cursed), not the author of the last word. */
function mayPass(state: GameState, playerId: string): boolean {
  const { phase, pending } = state.public;
  const hand = state.secret.hands[playerId] ?? [];
  return phase === "pending" && !!pending && (pending.lastNoperId ?? pending.actorId) !== playerId && !hasPassed(state, playerId)
    && seatOf(state, playerId).alive && (isCursed(state, playerId) ? hand.length > 0 : hand.some((card) => card.type === "nope"));
}

/**
 * "Tidak": this player lets the play (or the Nope) stand. Once every holder of a Nope has, it runs at once. Who they
 * are stays secret; with no holder at all, the window simply runs out.
 */
export function passNope(state: GameState, playerId: string, now: number, randomInt: RandomInt): GameState {
  if (!mayPass(state, playerId)) fail("Tidak ada yang perlu dijawab.");
  if (now >= state.public.deadline!) fail("Waktu sudah habis.");
  const next = structuredClone(state);
  const { id, nopes } = next.public.pending!;
  const before = next.public.players.filter((player) => hasPassed(next, player.id)).map((player) => player.id);
  next.secret.passed = { playId: id, nopes, ids: [...before, playerId] };
  return closeIfAnswered(next, now, randomInt);
}

/**
 * Runs the play once somebody said "Tidak" and nobody is left to ask (also after a cursed player's wrong guess took
 * the last card that could answer). Otherwise the window keeps its own clock.
 */
export function closeIfAnswered(state: GameState, now: number, randomInt: RandomInt): GameState {
  const { phase, players } = state.public;
  if (phase !== "pending" || !players.some((player) => hasPassed(state, player.id)) || players.some((player) => mayPass(state, player.id))) return state;
  return update(state, now, (done) => resolve(done, randomInt));
}

function transfer(state: GameState, from: string, to: string, cardId: string): Card {
  const card = removeFromHand(state, from, cardId);
  state.secret.hands[to]!.push(card);
  return card;
}

/** "Favor": the card moves, the public log says only that one did. A cursed giver never learns what it was. */
function give(state: GameState, from: string, to: string, cardId: string, randomInt: RandomInt) {
  const card = transfer(state, from, to, cardId);
  // A cursed player who asked for it must not know where it landed.
  if (isCursed(state, to)) shuffleHand(state, to, randomInt);
  noteTaking(state, log(state, "give", from, { targetId: to }), card, "favor", from, to, !isCursed(state, from));
}

/** A combo takes `cardId` out of the victim's hand; `asked` is the title a triple asked for. */
function steal(state: GameState, from: string, to: string, cardId: string, asked?: CardType) {
  const card = transfer(state, from, to, cardId);
  const seq = log(state, "take", to, { targetId: from, ...(asked && { cards: [asked] }) });
  // A card asked for by name is public anyway.
  noteTaking(state, seq, card, "steal", from, to, !!asked || !isCursed(state, from));
}

/** Whatever is stolen from the wearer of the crown comes out of the Stash, at random. */
function rob(state: GameState, from: string, to: string, randomInt: RandomInt) {
  const [card] = state.secret.stash!.splice(randomInt(state.secret.stash!.length), 1);
  const seq = log(state, "stash", to, { targetId: from });
  slip(state, to, card!, seq);
  noteReceipt(state, to, { seq, card: card!, how: "steal", fromId: from });
}

function resolveCombo(state: GameState, { actorId, combo, targetId, named, discardId }: Pending, randomInt: RandomInt) {
  if (combo !== "five" && guarded(state, targetId!)) {
    backToTurn(state);
    return rob(state, targetId!, actorId, randomInt);
  }
  // The target may have spent their last card on a Nope.
  if (combo === "pair" && state.secret.hands[targetId!]!.length > 0) {
    // New positions for every steal, so a position tells nothing.
    shuffleHand(state, targetId!, randomInt);
    state.public.phase = "pick";
    return;
  }
  backToTurn(state);
  if (combo === "five") {
    const card = state.public.discardPile.find((other) => other.id === discardId)!;
    state.public.discardPile = state.public.discardPile.filter((other) => other !== card);
    state.secret.hands[actorId]!.push(card);
    noteReceipt(state, actorId, { seq: log(state, "take", actorId, { cards: [card.type] }), card, how: "discard" });
    return;
  }
  const card = state.secret.hands[targetId!]!.find((other) => other.type === named);
  if (card) steal(state, targetId!, actorId, card.id, named!);
  else log(state, "no-card", targetId!);
}

/** "Pair": the thief takes the face-down card at `index` of the target's shuffled hand. */
export function pickCard(state: GameState, playerId: string, index: number, now: number): GameState {
  requirePhase(state, "pick");
  const { actorId, targetId } = state.public.pending!;
  if (playerId !== actorId) fail("Bukan giliranmu mengambil kartu.");
  const card = state.secret.hands[targetId!]![index] ?? fail("Posisi tidak sah.");
  return update(state, now, (next) => {
    steal(next, targetId!, actorId, card.id);
    backToTurn(next);
  });
}

/** The Nope window has closed: run the play, unless it was cancelled. */
function resolve(next: GameState, randomInt: RandomInt) {
  const pending = next.public.pending!;
  const { actorId, type, targetId, nopes } = pending;
  if (nopes % 2 === 1) {
    log(next, "cancelled", actorId);
    return backToTurn(next);
  }
  if (pending.combo) return resolveCombo(next, pending, randomInt);
  const top = () => next.secret.drawPile.slice(0, peekSize(type!));
    switch (type) {
      case "attack":
      case "targeted-attack": {
        const index = type === "attack" ? nextAliveIndex(next) : next.public.players.findIndex((player) => player.id === targetId);
        return passTurn(next, index, next.public.attacked ? next.public.turnsOwed + 2 : 2, true);
      }
      case "skip":
      case "reverse":
        // With two players left a Reverse is a Skip; under an Attack either ends one owed turn only.
        if (type === "reverse") next.public.direction = next.public.direction === -1 ? 1 : -1;
        // Recorded now, so the line stays right however the turns go later.
        if (next.public.turnsOwed > 1) log(next, "owes", actorId, { cards: [type], count: next.public.turnsOwed - 1 });
        return endTurn(next);
      case "favor":
        if (guarded(next, targetId!)) {
          backToTurn(next);
          return rob(next, targetId!, actorId, randomInt);
        }
        // The target may have spent their last card on a Nope.
        if (next.secret.hands[targetId!]!.length === 0) {
          log(next, "no-card", targetId!);
          return backToTurn(next);
        }
        next.public.phase = "favor";
        return;
      case "shuffle":
        setDrawPile(next, shuffle(next.secret.drawPile, randomInt));
        return backToTurn(next);
      case "super-skip":
        // Every owed turn ends at once.
        return passTurn(next, nextAliveIndex(next), 1, false);
      case "swap-ends": {
        const pile = [...next.secret.drawPile];
        if (pile.length > 1) [pile[0], pile[pile.length - 1]] = [pile.at(-1)!, pile[0]!];
        setDrawPile(next, pile);
        return backToTurn(next);
      }
      case "catomic": {
        const bombs = next.secret.drawPile.filter((card) => card.type === "bomb");
        setDrawPile(next, [...bombs, ...shuffle(next.secret.drawPile.filter((card) => card.type !== "bomb"), randomInt)]);
        // Shown on the way up, so the table knows what the top cards are.
        next.public.revealed = bombs;
        log(next, "catomic", actorId, { count: bombs.length });
        return endTurn(next);
      }
      case "mark": {
        const free = next.secret.hands[targetId!]!.filter((card) => !card.marked);
        backToTurn(next);
        if (free.length === 0) return void log(next, "no-card", targetId!);
        free[randomInt(free.length)]!.marked = true;
        return void log(next, "mark", actorId, { targetId: targetId! });
      }
      case "curse": {
        backToTurn(next);
        // The target may have gone out in the meantime.
        if (!seatOf(next, targetId!).alive) return;
        seatOf(next, targetId!).cursed = true;
        shuffleHand(next, targetId!, randomInt);
        // What they were told about earlier cards goes too.
        delete next.secret.received?.[targetId!];
        delete next.secret.lost?.[targetId!];
        return void log(next, "curse", actorId, { targetId: targetId! });
      }
      case "garbage": {
        const waiting = next.public.players.filter((player) => player.alive && next.secret.hands[player.id]!.length > 0).map((player) => player.id);
        if (waiting.length === 0) return backToTurn(next);
        next.public.garbage = { waiting };
        next.secret.garbage = {};
        next.public.phase = "garbage";
        return;
      }
      case "personal-attack":
        // Three turns, this one included; an attack already on this player stacks.
        return passTurn(next, next.public.currentPlayerIndex, next.public.attacked ? next.public.turnsOwed + 3 : 3, true);
      case "bury":
        if (next.secret.drawPile.length === 0) return backToTurn(next);
        next.secret.held = takeTop(next);
        next.public.phase = "bury";
        return;
      case "tower":
        backToTurn(next);
        if (next.public.stash!.ownerId || !seatOf(next, actorId).alive) return;
        next.public.stash!.ownerId = actorId;
        return void log(next, "crown", actorId);
      case "take-that": {
        backToTurn(next);
        const target = seatOf(next, targetId!);
        // They may have gone out, or been given one, in the meantime.
        if (!target.alive || target.takeThat) return void log(next, "no-card", targetId!);
        const at = next.public.discardPile.findLastIndex((card) => card.type === "take-that");
        const [trap] = next.public.discardPile.splice(at, 1);
        target.takeThat = { by: actorId, card: trap! };
        return;
      }
      case "potluck": {
        const waiting = fromSeat(next, actorId).filter((player) => next.secret.hands[player.id]!.length > 0).map((player) => player.id);
        if (waiting.length === 0) return backToTurn(next);
        next.public.garbage = { waiting };
        next.secret.garbage = {};
        next.public.phase = "garbage";
        return;
      }
      case "see-3":
      case "see-5":
        next.secret.peek = { playerId: actorId, cards: top() };
        return backToTurn(next);
      case "alter-3":
      case "alter-5":
      case "alter-now":
      case "share-future":
        next.secret.peek = { playerId: actorId, cards: top() };
        next.public.phase = "alter";
        return;
      case "reveal-3":
        next.public.revealed = top();
        next.public.lastReveal = { seq: pending.id, cards: next.public.revealed.map((card) => card.type) };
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
}

/** "Favor": the target picks the card. */
export function giveCard(state: GameState, playerId: string, cardId: string, now: number, randomInt: RandomInt): GameState {
  requirePhase(state, "favor");
  const { actorId, targetId } = state.public.pending!;
  if (playerId !== targetId) fail("Bukan kamu yang diminta memberi kartu.");
  return update(state, now, (next) => {
    give(next, playerId, actorId, named(next, playerId, cardId).id, randomInt);
    backToTurn(next);
  });
}

/** The living players from `playerId` on, in the direction of play. */
function fromSeat(state: GameState, playerId: string): PublicPlayer[] {
  const { players, direction } = state.public;
  const start = players.findIndex((player) => player.id === playerId);
  return players.map((_, step) => players[(start + step * direction + players.length * players.length) % players.length]!).filter((player) => player.alive);
}

/** Every chosen card goes into the pile at once: shuffled in ("Garbage Collection") or stacked on top ("Potluck"). */
function collect(state: GameState, randomInt: RandomInt) {
  const potluck = state.public.pending!.type === "potluck";
  // In turn order from the one who played it, whenever each made up their mind.
  const chosen = fromSeat(state, state.public.pending!.actorId).flatMap((player) => (state.secret.garbage?.[player.id] ? [[player.id, state.secret.garbage[player.id]!] as const] : []));
  const deposits = chosen.map(([playerId, cardId]) => {
    const card = removeFromHand(state, playerId, cardId);
    // Told afterwards, also to a cursed player, who chose without looking.
    state.secret.lost = { ...state.secret.lost, [playerId]: { seq: state.public.pending!.id, card, how: "garbage", byId: playerId } };
    return card;
  });
  state.secret.garbage = {};
  state.public.garbage = null;
  // "Potluck": each card goes on top of the last, so the latest player's lies highest.
  setDrawPile(state, potluck ? [...deposits.reverse(), ...state.secret.drawPile] : shuffle([...state.secret.drawPile, ...deposits], randomInt));
  log(state, potluck ? "potluck" : "garbage", state.public.pending!.actorId);
  backToTurn(state);
}

/** "Garbage Collection": one secret choice per player; the last one runs it. */
export function collectGarbage(state: GameState, playerId: string, cardId: string, randomInt: RandomInt, now: number): GameState {
  requirePhase(state, "garbage");
  if (!state.public.garbage!.waiting.includes(playerId)) fail("Kamu tidak sedang diminta menyetor kartu.");
  const card = named(state, playerId, cardId);
  return update(state, now, (next) => {
    next.secret.garbage = { ...next.secret.garbage, [playerId]: card.id };
    next.public.garbage = { waiting: next.public.garbage!.waiting.filter((id) => id !== playerId) };
    if (next.public.garbage.waiting.length === 0) collect(next, randomInt);
  });
}

/** "Alter the Future": `cardIds` is the new order of the peeked cards, top first. */
export function reorderTop(state: GameState, playerId: string, cardIds: readonly string[], now: number): GameState {
  requirePhase(state, "alter");
  if (state.public.pending!.actorId !== playerId) fail("Bukan giliranmu menyusun kartu.");
  const seen = state.secret.peek!.cards;
  if (cardIds.length !== seen.length || new Set(cardIds).size !== seen.length) fail("Susunan harus memuat tiap kartu sekali.");
  const ordered = cardIds.map((id) => seen.find((card) => card.id === id) ?? fail("Kartu itu tidak termasuk yang diintip."));
  return update(state, now, (next) => {
    setDrawPile(next, [...ordered, ...next.secret.drawPile.slice(ordered.length)]);
    next.secret.peek = { playerId, cards: ordered };
    share(next);
    backToTurn(next);
  });
}

/** "Share the Future": the next player sees the order too. */
function share(next: GameState) {
  if (next.public.pending!.type !== "share-future") return;
  const sharedWith = next.public.players[nextAliveIndex(next)]!.id;
  next.secret.peek = { ...next.secret.peek!, sharedWith };
  log(next, "share", next.public.pending!.actorId, { targetId: sharedWith });
}

/** "Bury": the drawn card goes back into gap `position` (0 is the top), and the turn ends. */
function inter(next: GameState, position: number) {
  const card = next.secret.held!;
  next.secret.held = null;
  setDrawPile(next, next.secret.drawPile.toSpliced(position, 0, card));
  log(next, "bury", next.public.pending!.actorId);
  endTurn(next);
}

export function buryCard(state: GameState, playerId: string, position: number, now: number): GameState {
  requirePhase(state, "bury");
  if (state.public.pending!.actorId !== playerId) fail("Bukan kamu yang menyelipkan kartu.");
  if (!Number.isInteger(position) || position < 0 || position > state.secret.drawPile.length) fail("Posisi tidak sah.");
  return update(state, now, (next) => inter(next, position));
}

function place(next: GameState, choice: "keep" | "top") {
  const card = next.secret.held!;
  next.secret.held = null;
  log(next, choice === "keep" ? "keep" : "put-top", next.public.pending!.actorId);
  if (choice === "keep") next.secret.hands[next.public.pending!.actorId]!.push(card);
  else setDrawPile(next, [card, ...next.secret.drawPile]);
  endTurn(next);
}

/** "Raising Heck": keep the card or put it on top; either way the turn ends. */
export function placeHeld(state: GameState, playerId: string, choice: "keep" | "top", now: number): GameState {
  requirePhase(state, "heck");
  if (state.public.pending!.actorId !== playerId) fail("Bukan giliranmu memilih.");
  if (choice !== "keep" && choice !== "top") fail("Pilihan tidak dikenal.");
  return update(state, now, (next) => place(next, choice));
}

function arrange(next: GameState, keep: Charm) {
  next.secret.duel.sort((a) => (a.type === keep ? -1 : 1));
  next.public.phase = "duel-swap";
}

/** "Armageddon", step 1: the actor has seen both charms and chooses which one stays in front of them. */
export function placeCharms(state: GameState, playerId: string, keep: Charm, now: number): GameState {
  requirePhase(state, "duel-place");
  if (state.public.pending!.actorId !== playerId) fail("Bukan giliranmu meletakkan kartu.");
  if (keep !== "gold-charm" && keep !== "burnt-charm") fail("Pilihan tidak dikenal.");
  return update(state, now, (next) => arrange(next, keep));
}

function reveal(next: GameState, swap: boolean) {
  const { actorId, targetId } = next.public.pending!;
  const [actorCard, targetCard] = swap ? [next.secret.duel[1]!, next.secret.duel[0]!] : [next.secret.duel[0]!, next.secret.duel[1]!];
  next.secret.duel = [];
  const actorHasGold = actorCard.type === "gold-charm";
  const goldHolderId = actorHasGold ? actorId : targetId!;
  const burntHolderId = actorHasGold ? targetId! : actorId;
  next.secret.hands[goldHolderId]!.push(actorHasGold ? actorCard : targetCard);
  next.public.playmat.push(actorHasGold ? targetCard : actorCard);
  next.public.lastDuel = { actorId, targetId: targetId!, goldHolderId, burntHolderId, swapped: swap };
  log(next, "duel", burntHolderId, { targetId: goldHolderId });
  endanger(next, { playerId: burntHolderId, source: "burnt-charm" });
}

/** "Armageddon", step 2: the target keeps or swaps without looking, then both charms are revealed. */
export function answerDuel(state: GameState, playerId: string, swap: boolean, now: number): GameState {
  requirePhase(state, "duel-swap");
  if (playerId !== state.public.pending!.targetId) fail("Bukan kamu lawan adu ini.");
  return update(state, now, (next) => reveal(next, swap));
}

function extinguish(next: GameState, cardId: string) {
  const { playerId } = next.public.danger!;
  const card = removeFromHand(next, playerId, cardId);
  spend(next, card);
  log(next, "defuse", playerId, { cards: [card.type] });
  if (next.public.danger!.source === "bomb") next.public.phase = "reinsert";
  else if (next.public.danger!.source === "barking") resumeTurn(next);
  else endTurn(next);
}

const saves = (card: Card) => card.type === "defuse" || card.type === "gold-charm";

/** A cursed player in danger turns cards over one by one until a Defuse shows up. */
function searchBlind(next: GameState, card: Card) {
  if (saves(card)) return extinguish(next, card.id);
  flip(next, next.public.danger!.playerId, card);
  if (!canDefuse(next, next.public.danger!.playerId)) lose(next);
}

/** Spends a Defuse (or the gold charm). A bomb then has to be put back; the burnt charm ends the duel turn. */
export function defuse(state: GameState, playerId: string, cardId: string, now: number): GameState {
  requirePhase(state, "defuse");
  if (state.public.danger!.playerId !== playerId) fail("Bukan kamu yang terancam.");
  const card = named(state, playerId, cardId);
  if (isCursed(state, playerId)) return update(state, now, (next) => searchBlind(next, named(next, playerId, cardId)));
  if (!saves(card)) fail("Kartu itu tidak bisa memadamkan.");
  return update(state, now, (next) => extinguish(next, card.id));
}

/** Declines to defuse. */
export function giveUp(state: GameState, playerId: string, now: number): GameState {
  requirePhase(state, "defuse");
  if (state.public.danger!.playerId !== playerId) fail("Bukan kamu yang terancam.");
  return update(state, now, lose);
}

function insert(next: GameState, position: number) {
  const danger = next.public.danger!;
  if (danger.source !== "bomb") fail("Tidak ada Exploding Cat untuk diselipkan.");
  const imploding = danger.bomb.type === "imploding";
  setDrawPile(next, next.secret.drawPile.toSpliced(position, 0, imploding ? { ...danger.bomb, faceUp: true } : danger.bomb));
  log(next, imploding ? "reinsert-imploding" : "reinsert", danger.playerId);
  if (danger.fromHand) resumeTurn(next);
  else endTurn(next);
}

/** Puts the defused bomb (or the freshly drawn Imploding Cat, now face up) back into gap `position`: 0 is the top, `drawPileCount` the bottom. */
export function reinsertBomb(state: GameState, playerId: string, position: number, now: number): GameState {
  requirePhase(state, "reinsert");
  if (state.public.danger!.playerId !== playerId) fail("Bukan kamu yang menyelipkan Exploding Cat.");
  if (!Number.isInteger(position) || position < 0 || position > state.secret.drawPile.length) fail("Posisi tidak sah.");
  return update(state, now, (next) => insert(next, position));
}

/** Who the current phase is waiting on. */
export function waitingOn(state: GameState): string {
  const { phase, pending, danger } = state.public;
  if (phase === "turn") return currentPlayerId(state);
  if (phase === "target") return state.secret.staged!.actorId;
  if (phase === "favor" || phase === "duel-swap") return pending!.targetId!;
  if (phase === "defuse" || phase === "reinsert") return danger!.playerId;
  if (phase === "garbage") return state.public.garbage!.waiting[0]!;
  return pending!.actorId;
}

/**
 * Applies the timeout of an expired phase; returns the state unchanged before the deadline. No card is thrown
 * out of a hand, except the Defuse that saves its holder from a bomb.
 */
export function advance(state: GameState, now: number, randomInt: RandomInt): GameState {
  const { phase, deadline } = state.public;
  if (deadline === null || now < deadline) return state;
  return step(state, now, (next) => {
    const playerId = waitingOn(next);
    // The Nope window closing is how every play runs, not somebody running out of time.
    if (phase !== "pending" && phase !== "garbage") log(next, "timeout", playerId, { phase });
    const hand = next.secret.hands[playerId]!;
    const coin = () => randomInt(2) === 1;
    switch (phase) {
      case "garbage":
        // Whoever has not chosen gives a random card.
        for (const id of next.public.garbage!.waiting) {
          log(next, "timeout", id, { phase });
          const theirs = next.secret.hands[id]!;
          next.secret.garbage = { ...next.secret.garbage, [id]: theirs[randomInt(theirs.length)]!.id };
        }
        return collect(next, randomInt);
      case "turn":
        return receive(next, playerId, takeTop(next));
      case "target":
        // A card turned over blind is already on the table: it is lost.
        if (isCursed(next, playerId)) for (const id of next.secret.staged!.cardIds) flip(next, playerId, findInHand(next, playerId, id));
        next.secret.staged = null;
        return backToTurn(next);
      case "pending":
        return resolve(next, randomInt);
      case "pick": {
        const { targetId } = next.public.pending!;
        const theirs = next.secret.hands[targetId!]!;
        steal(next, targetId!, playerId, theirs[randomInt(theirs.length)]!.id);
        return backToTurn(next);
      }
      case "favor":
        give(next, playerId, next.public.pending!.actorId, hand[randomInt(hand.length)]!.id, randomInt);
        return backToTurn(next);
      case "alter":
        share(next);
        return backToTurn(next);
      case "bury":
        return inter(next, randomInt(next.secret.drawPile.length + 1));
      case "heck":
        return place(next, coin() ? "keep" : "top");
      case "duel-place":
        return arrange(next, coin() ? "gold-charm" : "burnt-charm");
      case "duel-swap":
        return reveal(next, coin());
      case "defuse": {
        if (isCursed(next, playerId)) {
          while (next.public.phase === "defuse") {
            const left = next.secret.hands[playerId]!;
            searchBlind(next, left[randomInt(left.length)]!);
          }
        } else {
          const card = hand.find((other) => other.type === "defuse") ?? hand.find((other) => other.type === "gold-charm")!;
          log(next, "auto-defuse", playerId);
          extinguish(next, card.id);
        }
        if (next.public.phase === "reinsert") insert(next, randomInt(next.secret.drawPile.length + 1));
        return;
      }
      case "reinsert":
        return insert(next, randomInt(next.secret.drawPile.length + 1));
    }
  });
}
