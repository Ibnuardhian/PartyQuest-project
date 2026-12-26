/**
 * Pure Release 1 engine. Every operation clones the state, so a rejected action (RuleError) changes nothing.
 * `public` is safe to show to everyone; `secret` holds hands, draw pile order (index 0 = top), peeks, and an
 * unconfirmed play. A pair steals in phase "pick": the victim's hand is shuffled, then the thief names a position.
 *
 * Time is injected (`now`, ms). Every decision gets a fresh deadline, except that choosing a target runs on the
 * turn's own clock; an action at or after the deadline is rejected and `advance` applies the timeout instead. A play opens the Nope window (phase "pending") whatever anyone holds,
 * and runs when the window expires.
 */

import { CARDS, copiesIn, type Card, type CardType, type ProfileId } from "../cards";
import { mayTargetSelf, comboOf, deal, PEEK_SIZE, RuleError, shuffle, timers, type Combo, type RandomInt, type Settings } from "../rules";

export type Phase = "turn" | "target" | "pending" | "pick" | "favor" | "alter" | "heck" | "duel-place" | "duel-swap" | "defuse" | "reinsert" | "game-over";
export type Charm = "gold-charm" | "burnt-charm";

export interface PublicPlayer {
  id: string;
  alive: boolean;
  handCount: number;
  /** The Exploding or Imploding Cat that eliminated this player. */
  bomb: Card | null;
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
  | "draw" | "bomb" | "defuse" | "reinsert" | "keep" | "put-top" | "duel" | "out" | "win";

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
}

export interface PublicState {
  profile: ProfileId;
  /** The Imploding pack is in this game (absent in rounds stored before it existed, like `direction`). */
  imploding: boolean;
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
  /** Who has to defuse or be eliminated, and why. */
  danger: { playerId: string; source: "bomb"; bomb: Card } | { playerId: string; source: "burnt-charm" } | null;
  /** Top cards shown to everyone by "Reveal the Future", until the draw pile changes. */
  revealed: Card[];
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
  how: "draw" | "favor" | "steal" | "discard";
  /** Who it came from (favor and steal). */
  fromId?: string;
}

/** The latest card another player took from a hand (Favor or a steal): told to the one who lost it only. */
export interface Loss {
  /** Log number of the event, so a phone shows each loss once. */
  seq: number;
  card: Card;
  how: "favor" | "steal";
  byId: string;
}

export interface SecretState {
  /** Per player; `received` and `lost` are absent in rounds stored before they were recorded. */
  received?: Record<string, Receipt>;
  lost?: Record<string, Loss>;
  hands: Record<string, Card[]>;
  drawPile: Card[];
  /** A play waiting for its target; the cards stay in the hand until it is chosen. */
  staged: { actorId: string; cardIds: string[]; type: CardType | null; combo: Combo | null } | null;
  /** What one player currently knows of the top of the pile ("See the Future", "Alter the Future"). */
  peek: { playerId: string; cards: Card[] } | null;
  /** The card taken from the bottom by "Raising Heck", not yet kept or put back. */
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

export function createGame(profile: ProfileId, playerIds: readonly string[], randomInt: RandomInt, now: number, settings: Settings = {}): GameState {
  const clock = timers(settings);
  if (new Set(playerIds).size !== playerIds.length) fail("Pemain ganda.");
  const imploding = settings.imploding === true;
  const { hands, drawPile, playmat, removed } = deal(profile, playerIds.length, randomInt, imploding);
  const seats = shuffle(playerIds, randomInt);
  return {
    public: {
      profile,
      imploding,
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
      lastDuel: null,
      winnerId: null,
      settings: clock,
      deadline: now + clock.turnMs,
      log: [],
    },
    secret: { staged: null, hands: Object.fromEntries(seats.map((id, index) => [id, hands[index]!])), drawPile, peek: null, held: null, duel: [], removed },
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
}

/** Runs `change` on a copy, re-derives the public counts, and sets the next deadline. */
function step(state: GameState, now: number, change: (next: GameState) => void): GameState {
  const next = structuredClone(state);
  change(next);
  const table = next.public;
  syncTable(next);
  // Choosing a target runs on the turn's clock, or a play left unfinished would restart the turn forever.
  if (table.phase === "target" || (state.public.phase === "target" && table.phase === "turn")) return next;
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

/** A card went from one hand to another: the taker and the loser are each told which. */
function noteTaking(state: GameState, seq: number, card: Card, how: Loss["how"], fromId: string, toId: string) {
  noteReceipt(state, toId, { seq, card, how, fromId });
  state.secret.lost = { ...state.secret.lost, [fromId]: { seq, card, how, byId: toId } };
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

function eliminate(state: GameState, playerId: string) {
  const player = state.public.players.find((other) => other.id === playerId)!;
  player.alive = false;
  log(state, "out", playerId);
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
    log(state, "win", alive[0]!.id);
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
  if (danger.source === "bomb") log(state, "bomb", danger.playerId);
  if (!canDefuse(state, danger.playerId)) lose(state);
}

/** A card has just left the draw pile for `playerId`'s turn. */
function receive(state: GameState, playerId: string, card: Card) {
  if (card.type === "bomb") return endanger(state, { playerId, source: "bomb", bomb: card });
  if (card.type === "imploding") {
    // No Defuse and no Nope: face up it eliminates at once, face down it only has to be put back.
    state.public.danger = { playerId, source: "bomb", bomb: card };
    state.public.pending = null;
    log(state, card.faceUp ? "imploded" : "imploding", playerId);
    if (card.faceUp) return lose(state);
    state.public.phase = "reinsert";
    return;
  }
  state.secret.hands[playerId]!.push(card);
  noteReceipt(state, playerId, { seq: log(state, "draw", playerId), card, how: "draw" });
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
export function choicesNeeded({ type, combo }: Pick<Staged, "type" | "combo">): (keyof Choice)[] {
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
  if ((type === "favor" || combo) && targetId && state.secret.hands[targetId]!.length === 0) fail("Pemain itu tidak punya kartu.");
  const { named, discardId } = choice;
  if (named !== undefined && (named === "bomb" || named === "imploding" || named === "burnt-charm" || !CARDS[named] || copiesIn(state.public.profile, named, state.public.imploding) === 0)) fail("Kartu itu tidak bisa diminta.");
  if (discardId !== undefined && !state.public.discardPile.some((card) => card.id === discardId)) fail("Kartu itu tidak ada di tumpukan buang.");
  const played = cardIds.map((cardId) => removeFromHand(state, actorId, cardId));
  for (const card of played) spend(state, card);
  state.secret.staged = null;
  const id = log(state, "play", actorId, {
    cards: played.map((card) => card.type),
    ...(type && type !== played[0]!.type && { as: type }),
    ...(targetId && { targetId }),
    ...(named && { named }),
  });
  state.public.pending = { id, actorId, type, combo, targetId, named: named ?? null, discardId: discardId ?? null, nopes: 0, lastNoperId: null };
  state.public.phase = "pending";
}

/** Commits a play, or waits in phase "target" when the choice has not been made yet. */
function stage(state: GameState, staged: Staged, choice: Choice) {
  const { actorId, type, combo } = staged;
  if (type === "armageddon" && state.public.playmat.length < 2) fail("Godcat dan Devilcat harus ada di alas.");
  if (Object.values(choice).some((value) => value !== undefined) || choicesNeeded(staged).length === 0) return commit(state, staged, choice);
  if (combo === "five" && state.public.discardPile.length === 0) fail("Tumpukan buang masih kosong.");
  const someoneToPick = state.public.players.some((player) => player.alive && player.id !== actorId && (!(type === "favor" || combo) || state.secret.hands[player.id]!.length > 0));
  if (combo !== "five" && !someoneToPick) fail("Tidak ada pemain yang bisa dipilih.");
  state.secret.staged = staged;
  state.public.phase = "target";
}

export function playCard(state: GameState, playerId: string, cardId: string, options: Choice & { as?: CardType }, now: number): GameState {
  requireTurn(state, playerId);
  const card = findInHand(state, playerId, cardId);
  const { as, ...choice } = options;
  let type = card.type;
  if (card.type === "gold-charm") {
    if (!as || !charmChoices(state.public.profile).includes(as)) fail("Pilih kartu yang ditiru Godcat.");
    type = as;
  } else {
    if (as) fail("Hanya Godcat yang bisa meniru kartu lain.");
    if (CARDS[type].timing !== "turn") fail("Kartu ini tidak bisa dimainkan sendiri.");
  }
  return update(state, now, (next) => stage(next, { actorId: playerId, cardIds: [cardId], type, combo: null }, choice));
}

/** Two or three of a title, or five different titles. */
export function playCombo(state: GameState, playerId: string, cardIds: readonly string[], choice: Choice, now: number): GameState {
  requireTurn(state, playerId);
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
  if (findInHand(state, playerId, cardId).type !== "nope") fail("Itu bukan kartu Nope.");
  if (playerId === (lastNoperId ?? actorId)) fail("Tidak bisa menjawab kartumu sendiri.");
  return update(state, now, (next) => {
    spend(next, removeFromHand(next, playerId, cardId));
    next.public.pending!.nopes += 1;
    next.public.pending!.lastNoperId = playerId;
    log(next, "nope", playerId);
  });
}

function transfer(state: GameState, from: string, to: string, cardId: string): Card {
  const card = removeFromHand(state, from, cardId);
  state.secret.hands[to]!.push(card);
  return card;
}

/** "Favor": the card moves, the public log says only that one did. */
function give(state: GameState, from: string, to: string, cardId: string) {
  const card = transfer(state, from, to, cardId);
  noteTaking(state, log(state, "give", from, { targetId: to }), card, "favor", from, to);
}

/** A combo takes `cardId` out of the victim's hand; `named` is the title a triple asked for. */
function steal(state: GameState, from: string, to: string, cardId: string, named?: CardType) {
  const card = transfer(state, from, to, cardId);
  noteTaking(state, log(state, "take", to, { targetId: from, ...(named && { cards: [named] }) }), card, "steal", from, to);
}

function resolveCombo(state: GameState, { actorId, combo, targetId, named, discardId }: Pending, randomInt: RandomInt) {
  // The target may have spent their last card on a Nope.
  if (combo === "pair" && state.secret.hands[targetId!]!.length > 0) {
    // New positions for every steal, so a position tells nothing.
    state.secret.hands[targetId!] = shuffle(state.secret.hands[targetId!]!, randomInt);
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
  const top = () => next.secret.drawPile.slice(0, PEEK_SIZE);
    switch (type) {
      case "attack":
      case "targeted-attack": {
        const index = type === "attack" ? nextAliveIndex(next) : next.public.players.findIndex((player) => player.id === targetId);
        return passTurn(next, index, next.public.attacked ? next.public.turnsOwed + 2 : 2, true);
      }
      case "skip":
        return endTurn(next);
      case "reverse":
        // With two players left this is a Skip; under an Attack it ends one owed turn only.
        next.public.direction = next.public.direction === -1 ? 1 : -1;
        return endTurn(next);
      case "favor":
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
}

/** "Favor": the target picks the card. */
export function giveCard(state: GameState, playerId: string, cardId: string, now: number): GameState {
  requirePhase(state, "favor");
  const { actorId, targetId } = state.public.pending!;
  if (playerId !== targetId) fail("Bukan kamu yang diminta memberi kartu.");
  return update(state, now, (next) => {
    give(next, playerId, actorId, cardId);
    backToTurn(next);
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
    backToTurn(next);
  });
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
  else endTurn(next);
}

/** Spends a Defuse (or the gold charm). A bomb then has to be put back; the burnt charm ends the duel turn. */
export function defuse(state: GameState, playerId: string, cardId: string, now: number): GameState {
  requirePhase(state, "defuse");
  if (state.public.danger!.playerId !== playerId) fail("Bukan kamu yang terancam.");
  const { type } = findInHand(state, playerId, cardId);
  if (type !== "defuse" && type !== "gold-charm") fail("Kartu itu tidak bisa memadamkan.");
  return update(state, now, (next) => extinguish(next, cardId));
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
  endTurn(next);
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
    if (phase !== "pending") log(next, "timeout", playerId, { phase });
    const hand = next.secret.hands[playerId]!;
    const coin = () => randomInt(2) === 1;
    switch (phase) {
      case "turn":
        return receive(next, playerId, takeTop(next));
      case "target":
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
        give(next, playerId, next.public.pending!.actorId, hand[randomInt(hand.length)]!.id);
        return backToTurn(next);
      case "alter":
        return backToTurn(next);
      case "heck":
        return place(next, coin() ? "keep" : "top");
      case "duel-place":
        return arrange(next, coin() ? "gold-charm" : "burnt-charm");
      case "duel-swap":
        return reveal(next, coin());
      case "defuse": {
        const card = hand.find((other) => other.type === "defuse") ?? hand.find((other) => other.type === "gold-charm")!;
        log(next, "auto-defuse", playerId);
        extinguish(next, card.id);
        if (next.public.phase === "reinsert") insert(next, randomInt(next.secret.drawPile.length + 1));
        return;
      }
      case "reinsert":
        return insert(next, randomInt(next.secret.drawPile.length + 1));
    }
  });
}
