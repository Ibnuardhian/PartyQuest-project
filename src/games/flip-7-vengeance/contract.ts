/**
 * Flip 7: Vengeance shared types, v1 scope only (docs/05 §Fase 1, v1 cut agreed with the user).
 * v1 deck: number cards 0-13 plus Negative Modifiers. Action cards (Just One More, Flip Four, Swap,
 * Steal, Discard) and Brutal Mode are v2 (docs/README.md §4 "Ditunda ke v2").
 * Rules: docs/02-game-rules-and-deck.md. State shape: docs/04-architecture-and-platform-integration.md §3.
 */

export const CARD_KINDS = ["NUMBER", "MODIFIER"] as const;
export type CardKind = (typeof CARD_KINDS)[number];

/** `DIV_2` halves the table's running sum and rounds down; the other modifiers subtract their value. */
export const MODIFIER_EFFECTS = ["-2", "-4", "-6", "-8", "-10", "DIV_2"] as const;
export type ModifierEffect = (typeof MODIFIER_EFFECTS)[number];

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

export type Card = NumberCard | ModifierCard;

export const FLIP_7_PHASES = ["DRAWING", "ROUND_OVER", "GAME_OVER"] as const;
export type Flip7Phase = (typeof FLIP_7_PHASES)[number];

export const PLAYER_STATUSES = ["ACTIVE", "STAY", "BUST"] as const;
export type PlayerStatus = (typeof PLAYER_STATUSES)[number];

export interface Flip7Settings {
  targetScore: 150 | 200 | 250;
  /** Brutal Mode (docs/02 §3): no round-score floor, Negative Modifiers can target BUST players, and Flip 7 pays +15 self or -15 to a chosen opponent. Default false (Standard Mode). */
  brutalMode: boolean;
}

export const DEFAULT_TARGET_SCORE = 200;
export const DEFAULT_BRUTAL_MODE = false;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 8;
/** Cards needed to end the round by collecting seven distinct number values (The Zero and Lucky 13's second 13 still count toward it). */
export const FLIP_7_COUNT = 7;

export interface PlayerPublicState {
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

export interface Flip7PublicState {
  phase: Flip7Phase;
  targetScore: number;
  brutalMode: boolean;
  players: PlayerPublicState[];
  currentPlayerIndex: number;
  drawPileCount: number;
  discardPileCount: number;
  topDiscard: Card | null;
  /** Set once at GAME_OVER; null while the game is still running. */
  winnerId: string | null;
}
