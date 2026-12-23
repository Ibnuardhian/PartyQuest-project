/**
 * Scoring and card-effect rules, full Phase 1 scope (Standard and Brutal Mode). Rules: docs/02 §2-3.
 *
 * Deviation (not covered by the PRD, documented here instead of a new open question since it only
 * affects the DIV_2 card's exact arithmetic): DIV_2 halves the round subtotal (floor) one more time,
 * applied after the fixed round ÷2 step and after the flat-amount modifiers (-2/-4/.../-10) subtract.
 * Modifiers apply in the order they were drawn (attached).
 */

import type { ModifierEffect, NumberCard, PendingActionType, PlayerPublicState, PlayerStatus } from "@/games/flip-7-vengeance/contract";

export const FLIP_7_BONUS = 15;

/** Short rules text for the in-game "Aturan Singkat" sheet (docs/02, docs/05 task 2.2), reused by the phone UI. */
export const QUICK_RULES = [
  "Giliran: Tarik Kartu (HIT) untuk menambah satu kartu angka, atau Berhenti (STAY) untuk berhenti di baris kamu ronde ini.",
  "Kartu angka kembar membuatmu Meledak (BUST) dan kehilangan skor ronde — kecuali Unlucky 7 (membersihkan barismu) dan Lucky 13 (boleh dua kali).",
  "The Zero mengunci skor ronde ke 0 dan melarang STAY; kamu wajib terus HIT sampai berhenti dengan cara lain.",
  "Negative Modifier dan kartu Action (Just One More, Flip Four, Swap, Steal, Discard) langsung dieksekusi ke target saat ditarik.",
  "Kumpulkan 7 kartu angka (Flip 7) untuk bonus +15 dan mengakhiri ronde seketika.",
  "Ronde berakhir saat semua pemain STAY/BUST atau ada yang Flip 7; game berakhir saat skor total seseorang mencapai target.",
] as const;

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

/** The Zero also blocks STAY: a player holding it must keep hitting (docs/02 §1). */
export function canStay(numberCards: readonly NumberCard[]): boolean {
  return !hasZeroLock(numberCards);
}

function applyModifiers(subtotal: number, modifierEffects: readonly ModifierEffect[]): number {
  let result = subtotal;
  for (const effect of modifierEffects) {
    result = effect === "DIV_2" ? Math.floor(result / 2) : result + Number(effect);
  }
  return result;
}

/**
 * Round score for one player (docs/02 §3). `modifierEffects` are in the order they were attached.
 * A BUSTed player's cards never count (their base is always 0): Standard Mode can't even target a BUST
 * player with a Negative Modifier, so their round score stays 0; Brutal Mode can, so it may go negative.
 * Standard Mode floors every other case at 0; Brutal Mode never floors (round scores may go negative).
 */
export function roundScore(numberCards: readonly NumberCard[], modifierEffects: readonly ModifierEffect[], status: PlayerStatus, brutalMode: boolean): number {
  if (status === "BUST") {
    if (!brutalMode) return 0;
    return applyModifiers(0, modifierEffects);
  }
  if (isFlip7(numberCards)) return FLIP_7_BONUS;
  if (hasZeroLock(numberCards)) {
    // Standard: locked at 0 outright. Brutal: locked at 0 base, but still reduced by attached modifiers.
    return brutalMode ? applyModifiers(0, modifierEffects) : 0;
  }
  const subtotal = applyModifiers(Math.floor(numberSum(numberCards) / 2), modifierEffects);
  return brutalMode ? subtotal : Math.max(0, subtotal);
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

/** Players eligible to receive a Negative Modifier: Standard excludes BUST players; Brutal includes everyone (docs/02 §3). */
export function validModifierTargets(players: readonly PlayerPublicState[], brutalMode: boolean): string[] {
  const pool = brutalMode ? players : players.filter((player) => player.status !== "BUST");
  return pool.map((player) => player.id);
}

/**
 * Players eligible as an Action card's target: anyone not BUST, STAY included (docs/02 §2.2), regardless
 * of game mode. Steal's target must be an opponent ("lawan"); the other four Action kinds allow self-targeting.
 * DISCARD additionally requires the target to hold a card: picking a target then stalls on an empty
 * card-choice step with nothing to select and no way to resolve it.
 */
export function validActionTargets(players: readonly PlayerPublicState[], type: PendingActionType, actorId: string): string[] {
  const nonBust = players.filter((player) => player.status !== "BUST");
  if (type === "STEAL") return nonBust.filter((player) => player.id !== actorId).map((player) => player.id);
  if (type === "DISCARD") return nonBust.filter((player) => player.numberCards.length + player.modifiers.length > 0).map((player) => player.id);
  return nonBust.map((player) => player.id);
}
