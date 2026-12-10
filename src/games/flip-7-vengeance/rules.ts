/**
 * Scoring and card-effect rules, v1 scope (Standard mode only; Brutal Mode is v2). Rules: docs/02 §2-3.
 *
 * v1 decision (not covered by the PRD, documented here instead of a new open question since it only
 * affects the DIV_2 card's exact arithmetic): DIV_2 halves the round subtotal (floor) one more time,
 * applied after the fixed round ÷2 step and after the flat-amount modifiers (-2/-4/.../-10) subtract.
 * Modifiers apply in the order they were drawn (attached).
 */

import type { ModifierEffect, NumberCard } from "@/games/flip-7-vengeance/contract";

export const FLIP_7_BONUS = 15;

/** Sum of a player's number cards. The Zero card contributes 0 regardless of its own "value" field. */
export function numberSum(numberCards: readonly NumberCard[]): number {
  return numberCards.reduce((sum, card) => sum + card.value, 0);
}

/** True while the player's row holds an un-cleared Zero card (it locks the round score to 0 unless Flip 7 is reached). */
export function hasZeroLock(numberCards: readonly NumberCard[]): boolean {
  return numberCards.some((card) => card.special === "ZERO");
}

export function isFlip7(numberCards: readonly NumberCard[]): boolean {
  return numberCards.length >= 7;
}

/**
 * Standard-mode round score for one player. `modifierEffects` are in the order they were attached.
 * Floors at 0 (Standard Mode never scores a round below zero, per docs/02 §3).
 */
export function roundScore(numberCards: readonly NumberCard[], modifierEffects: readonly ModifierEffect[]): number {
  if (isFlip7(numberCards)) return FLIP_7_BONUS;
  if (hasZeroLock(numberCards)) return 0;
  let subtotal = Math.floor(numberSum(numberCards) / 2);
  for (const effect of modifierEffects) {
    subtotal = effect === "DIV_2" ? Math.floor(subtotal / 2) : subtotal + Number(effect);
  }
  return Math.max(0, subtotal);
}

/**
 * True when adding `incoming` to `existing` busts the player: a duplicate number value, except Unlucky 7
 * (never busts; it clears the row instead, handled by the engine) and a second copy of value 13 while
 * Lucky 13 is in play (a third 13 does bust). Docs/02 §1-2.
 */
export function wouldBust(existing: readonly NumberCard[], incoming: NumberCard): boolean {
  if (incoming.special === "UNLUCKY_7") return false;
  const duplicateCount = existing.filter((card) => card.value === incoming.value).length;
  if (duplicateCount === 0) return false;
  if (incoming.value === 13) return duplicateCount >= 2;
  return true;
}
