/**
 * Lucky 7 shared types, full Phase 1 scope (108-card deck, docs/05 §Fase 1 penuh).
 * Rules: docs/02-game-rules-and-deck.md. State shape: docs/04-architecture-and-platform-integration.md §3.
 */

export const CARD_KINDS = ["NUMBER", "MODIFIER", "ACTION"] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** `DIV_2` halves the number sum (rounded down) before the other modifiers subtract their value. */
export const MODIFIER_EFFECTS = ["-2", "-4", "-6", "-8", "-10", "DIV_2"] as const;
export type ModifierEffect = (typeof MODIFIER_EFFECTS)[number];

/** docs/02 §1: 2 copies each, 10 Action cards total. */
export const ACTION_KINDS = ["JUST_ONE_MORE", "FLIP_FOUR", "SWAP", "STEAL", "DISCARD"] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

export interface NumberCard {
  kind: "NUMBER";
  id: string;
  /** 0 (The Zero), 1-6, 7 (one copy is Unlucky 7), 8-12, 13 (one copy is Lucky 13). */
  value: number;
  special: "ZERO" | "UNLUCKY_7" | "LUCKY_13" | null;
}

export interface ModifierCard {
  kind: "MODIFIER";
  id: string;
  effect: ModifierEffect;
}

export interface ActionCard {
  kind: "ACTION";
  id: string;
  action: ActionKind;
}

export type Card = NumberCard | ModifierCard | ActionCard;

export const LUCKY_7_PHASES = [
  "DRAWING",
  "PENDING_TARGET_PLAYER",
  "PENDING_TARGET_CARD",
  "PENDING_BRUTAL_LUCKY7_CHOICE",
  "ROUND_OVER",
  "GAME_OVER",
] as const;
export type Lucky7Phase = (typeof LUCKY_7_PHASES)[number];

/** Which card is being resolved by a pending target selection: a Negative Modifier or one of the five Action cards. */
export type PendingActionType = "MODIFIER" | ActionKind;

/** Multi-step picks (Swap needs two player+card pairs); Steal/Discard only use PLAYER then CARD. */
export const PENDING_STEPS = ["PLAYER", "CARD", "SECOND_PLAYER", "SECOND_CARD"] as const;
export type PendingStep = (typeof PENDING_STEPS)[number];

export interface PendingAction {
  type: PendingActionType;
  /** The player who controls this pending action's target choices: normally whoever drew the card, or the Flip Four/Just One More target when the card surfaced from one of those (docs/02 §2.5, [F5]). */
  actorId: string;
  card: Card;
  step: PendingStep;
  firstPlayerId?: string;
  firstCardId?: string;
  secondPlayerId?: string;
}

/** A Modifier/Action card drawn mid-Flip-Four, held until the forced 4 draws finish ([F4], docs/02 §1 footer). */
export interface DeferredQueueItem {
  /** Always the Flip Four target: they drew the card, so they control its eventual target choices. */
  actorId: string;
  card: Card;
}

export const LAST_ACTION_KINDS = ["HIT", "STAY", "MODIFIER", ...ACTION_KINDS, "LUCKY7_BONUS", "NEW_ROUND"] as const;
export type LastActionKind = (typeof LAST_ACTION_KINDS)[number];

/**
 * Structured "what just happened" event for the TV/HP Last Action Banner (docs/04 §3, docs/05 task 2.1). A new
 * round bumps `seq` so the UI can tell two different events with the same kind/actor apart.
 */
export interface LastAction {
  seq: number;
  kind: LastActionKind;
  byPlayerId: string;
  targetPlayerId: string | null;
  secondTargetPlayerId: string | null;
  card: Card | null;
}

/** A place a card moves between: the draw pile, the discard pile, or a player's row (the player id). */
export type CardPlace = "deck" | "discard" | (string & {});

/** One card movement. The card has already left the draw pile, so nothing secret is in it. */
export interface CardMove {
  card: Card;
  from: CardPlace;
  to: CardPlace;
  /** The card busts `to`: it is shown against its duplicate, then discarded, and never joins the row. */
  bust?: true;
  /** Moves at the same moment as the move before it (Swap, a cleared row). */
  together?: true;
}

/** Everything one operation did to the cards, in order (empty for STAY and the like). */
export interface MotionEvent {
  seq: number;
  /** Epoch ms at which every screen starts it; the adapter stamps it, the engine leaves it null. */
  startAt: number | null;
  moves: CardMove[];
}

export const PLAYER_STATUSES = ["ACTIVE", "STAY", "BUST"] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];

export interface Lucky7Settings {
  /** The lobby only offers 150/200/250 (enforced by `lucky7SettingsSchema`); the engine itself accepts any positive target so tests can use small values. */
  targetScore: number;
  /** Brutal Mode (docs/02 §3): no round-score floor, Negative Modifiers can target BUST players, and Lucky 7 pays +15 self or -15 to a chosen opponent. Default false (Standard Mode). */
  brutalMode: boolean;
  /** Play mode; absent means "vengeance", the only one built. */
  mode?: "vengeance";
}

export const DEFAULT_TARGET_SCORE = 200;
export const DEFAULT_BRUTAL_MODE = false;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 12;
/** Cards needed to end the round by collecting seven distinct number values (The Zero and Lucky 13's second 13 still count toward it). */
export const LUCKY_7_COUNT = 7;

/** "aman" banks early, "greedy" pushes further, "pemburu" chases Lucky 7. */
export const BOT_STYLES = ["aman", "greedy", "pemburu"] as const;
export type BotStyle = (typeof BOT_STYLES)[number];

export interface PlayerPublicState {
  /** A computer player: the server plays its turns (`bot.ts`). */
  bot?: true;
  /** How a bot plays, drawn at random for each game. */
  botStyle?: BotStyle;
  /** Bots only: who last put a Negative Modifier on it, until it has gone after them (`bot.ts`). */
  lastAttackerId?: string;
  id: string;
  name: string;
  status: PlayerStatus;
  /** Number cards in front of the player this round, in draw order. */
  numberCards: Card[];
  /** Negative Modifiers attached to the player this round. */
  modifiers: Card[];
  roundScore: number;
  totalScore: number;
}

export interface Lucky7PublicState {
  phase: Lucky7Phase;
  targetScore: number;
  brutalMode: boolean;
  players: PlayerPublicState[];
  currentPlayerIndex: number;
  drawPileCount: number;
  discardPileCount: number;
  topDiscard: Card | null;
  /** Set once at GAME_OVER; null while the game is still running. */
  winnerId: string | null;
  /**
   * Non-null only while a Sudden Death decider is in progress ([F2]): the ids of the players who tied for the
   * highest total score the round the target was first reached. The next round is still a normal round for
   * everyone, but only these contenders' round score decides the winner; a repeat tie keeps this list (narrowed
   * to just the players still tied) and plays another decider round.
   */
  suddenDeathContenderIds: string[] | null;
  /** Non-null while a Negative Modifier or Action card needs a target (or further target) picked; phase mirrors `step`. */
  pendingAction: PendingAction | null;
  /** Non-null only in `PENDING_BRUTAL_LUCKY7_CHOICE`: the player who just reached Lucky 7 under Brutal Mode. */
  pendingBrutalLucky7: { playerId: string } | null;
  /**
   * One entry per Just One More forced draw still resolving this episode (appended, never overwritten, so a
   * Just One More that triggers another nested or queued Just One More doesn't lose the earlier target): each
   * listed player becomes STAY once everything settles, unless they Busted, hit Lucky 7, or are holding The Zero
   * ([F5]). Empty while none are pending.
   */
  justOneMoreTargetIds: string[];
  /** Modifier/Action cards drawn mid-Flip-Four, waiting their turn to be resolved one at a time after the forced draws finish ([F4]). */
  deferredQueue: DeferredQueueItem[];
  /** Last resolved event, for the Last Action Banner (docs/05 task 2.1); null before anything has happened. */
  lastAction: LastAction | null;
  /**
   * Epoch ms since whoever is named by `currentPlayerIndex`/`pendingAction.actorId`/`pendingBrutalLucky7.playerId`
   * became responsible for the next decision; null during ROUND_OVER/GAME_OVER, when nobody is. The adapter
   * (`server/online.ts`, not the engine) stamps this on every actor change and uses it with `usesPresence` to
   * auto-resolve an offline player's turn instead of stalling the room.
   */
  actorSince: number | null;
  /** The last few operations' card moves, newest last; absent in sessions stored before it existed. */
  events?: MotionEvent[];
}
