/** Nine Lives shared types. Rules: docs/02-game-rules-and-deck.md; state shape: docs/04 §3. */

export const CARD_EFFECTS = ["NONE", "REVERSE", "SKIP", "SUPER_STEAL", "SET_TO_0", "SET_TO_9"] as const;
export type CardEffect = (typeof CARD_EFFECTS)[number];

/** One of the 29 card kinds in the master table (docs/02 §1.1). */
export interface CardVariant {
  /** Row number in the master table (1-29). */
  no: number;
  /** Big label on the card: "-2" … "+8", "SET KE 0", "SET KE 9". */
  label: string;
  /** Number added to the table total; 0 for the two total setters. */
  value: number;
  effect: CardEffect;
  copies: number;
  /** Color name from the table (Indonesian). */
  colorName: string;
  /** One hex, or two for a gradient. */
  colors: readonly [string] | readonly [string, string];
  /** Short Indonesian title shown under the label, e.g. "REVERSE" or "Tambah 3". */
  indonesianTitle: string;
  /** One-line Indonesian explanation of what the card does. */
  indonesianDesc: string;
}

/** A physical card in the 91-card deck. */
export interface Card extends Omit<CardVariant, "copies" | "no"> {
  /** "card_01" … "card_91". */
  id: string;
  variantNo: number;
}

/**
 * Engine phases. The lobby belongs to the platform, so a game starts in PLAYING.
 * SUPER_STEAL_SELECT: the Curi 9 owner picks a victim (own 10 s timer, no chess clock).
 * BUST_ANIMATION: short pause after a bust before the bust player opens the next round (no chess clock).
 */
export const NINE_LIVES_PHASES = ["PLAYING", "SUPER_STEAL_SELECT", "BUST_ANIMATION", "GAME_OVER"] as const;
export type NineLivesPhase = (typeof NINE_LIVES_PHASES)[number];

export type Direction = 1 | -1;

export interface NineLivesSettings {
  /** Chess-clock budget per player for the whole game, in seconds (K3). 0 = Santai (no clock, the default), 180 = Rapid. */
  playerSeconds: number;
}

/** Default is Santai (no clock); "Rapid" is the 3-minute chess clock. */
export const DEFAULT_PLAYER_SECONDS = 0;
export const RAPID_PLAYER_SECONDS = 180;
/** Santai mode: no chess clock at all (a setting of 0). */
export const UNTIMED_PLAYER_SECONDS = 0;
export const MIN_PLAYER_SECONDS = 60;
export const MAX_PLAYER_SECONDS = 900;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
export const HAND_SIZE = 4;
export const STARTING_SCORE_CARDS = 4;
export const BUST_LIMIT = 9;
export const STANDARD_STEAL = 4;
export const SUPER_STEAL_MAX = 9;
/** K10: picking a Curi 9 victim has its own timer and does not use the player's clock. */
export const SUPER_STEAL_SELECT_MS = 10_000;
/** Pause after a bust so screens can show the explosion before the next round. */
export const BUST_ANIMATION_MS = 7_000;
/**
 * After a REVERSE the next turn starts this much later, so the 1.9 s burst and the `reverse` sound (about 1.2 s, cued
 * 180 ms in) finish first, with room for the state to reach the screens. The next player's clock starts after it.
 */
export const REVERSE_HOLD_MS = 2_300;

export interface PublicPlayer {
  /** A computer player: the server plays its turns (`bot.ts`). */
  bot?: true;
  id: string;
  name: string;
  seatIndex: number;
  /** Room color key picked in the lobby (e.g. "ungu"); null when the platform gave none. */
  color: string | null;
  handCount: number;
  scoreCount: number;
  /** Chess-clock time left in milliseconds, not counting the turn that is running now. */
  clockRemainingMs: number;
}

/** How the last bust was settled; public so the TV and phones can explain it. */
export interface BustResult {
  bustPlayerId: string;
  /** Total that caused the bust, e.g. 11. */
  bustTotal: number;
  /** Who received the spoils: the last other player (K4) or the Curi 9 owner. */
  receiverPlayerId: string;
  /** Whose score pile was raided; null when there was no victim with points (super steal with nobody to rob). */
  victimPlayerId: string | null;
  stolenScoreCards: number;
  sweptDiscardCards: number;
  superSteal: boolean;
}

export interface TurnEffect {
  seq: number;
  kind: "SKIP" | "REVERSE";
  byPlayerId: string;
  /** The player whose turn was skipped (SKIP only). */
  skippedPlayerId: string | null;
  /** Direction of play after the effect. */
  direction: Direction;
}

/** Track record for the final screen (all public facts: who busted and who took what). */
export interface PlayerStats {
  busts: number;
  /** Busts by this player with no other player busting in between. */
  bustStreak: number;
  bestBustStreak: number;
  /** Most score cards received in one bust (stolen + Pot). */
  biggestGain: number;
  /** Score cards taken from other players over the game. */
  pointsStolen: number;
}

export interface NineLivesPublicState {
  phase: NineLivesPhase;
  /** Seat order; turn order walks this list in `direction`. */
  players: PublicPlayer[];
  currentTurnIndex: number;
  direction: Direction;
  currentTotal: number;
  drawPileCount: number;
  initialDrawPileCount: number;
  /** "Kartu ke-X dari Y": how many cards have been drawn from the draw pile so far. */
  cardsDrawnFromPile: number;
  discardPileCount: number;
  /** Only the top discard is public (Mode Ketegangan: no list of played cards). */
  topDiscardCard: Card | null;
  /** Player whose Curi 9 is armed for the very next play. */
  activeSuperStealByPlayerId: string | null;
  lastPlayedByPlayerId: string | null;
  /** The most recent player before `lastPlayedByPlayerId` who is a different person (for steals after a 2-player Skip). */
  previousOtherPlayerId: string | null;
  bustPlayerId: string | null;
  lastBust: BustResult | null;
  /** Latest Skip / Reverse effect; `seq` grows with every effect so screens can toast each one once. Absent in older rooms. */
  lastEffect?: TurnEffect | null;
  /** Whose chess clock is running and since when (ISO). Null outside PLAYING. */
  /** True in Santai mode: nobody has a chess clock. Absent in rooms created before the mode existed. */
  untimed?: boolean;
  clockPlayerId: string | null;
  clockStartedAt: string | null;
  /** When the current timed step ends: turn clock, Curi 9 pick, or bust pause. */
  phaseDeadlineAt: string | null;
  /** Players allowed to be robbed in SUPER_STEAL_SELECT. */
  stealTargetIds: string[];
  winnerIds: string[];
  /** Per-player track record; absent in rooms created before it existed. */
  stats?: Record<string, PlayerStats>;
  /** Why the game ended. */
  endReason: "bust-after-empty-pile" | "hand-empty" | "too-few-players" | "host-restart" | null;
}

export interface NineLivesSecretState {
  /** Top of the pile is the end of the array. */
  drawPile: Card[];
  discardPile: Card[];
  hands: Record<string, Card[]>;
  scorePiles: Record<string, Card[]>;
}

export interface NineLivesState {
  public: NineLivesPublicState;
  secret: NineLivesSecretState;
  settings: NineLivesSettings;
}

export interface NineLivesContext {
  now: number;
  /** Uniform [0, 1). Injected for deterministic tests. */
  random?: () => number;
}

export type NineLivesAction =
  | { type: "play-card"; playerId: string; cardId: string }
  | { type: "pick-steal-target"; playerId: string; targetPlayerId: string }
  /** Host only (checked by the server adapter): ends the running game without a winner so the room can start over. */
  | { type: "restart-game"; playerId: string };

export class NineLivesRuleError extends Error {}

/** True while the running turn has not started yet (the REVERSE hold): nobody may play, and no clock runs. */
export function turnHeld(pub: Pick<NineLivesPublicState, "phase" | "clockStartedAt">, now: number) {
  return pub.phase === "PLAYING" && !!pub.clockStartedAt && now < Date.parse(pub.clockStartedAt);
}
