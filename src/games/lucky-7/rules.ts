/**
 * Scoring and card-effect rules, full Phase 1 scope (Standard and Brutal Mode). Rules: docs/02 §2-3.
 *
 * Numbers count in full (user decision, 24 December 2026, overriding the PRD's round ÷2 step): the sum is halved only
 * by the ÷2 modifier card, always before the minus modifiers, whatever order they were attached in.
 */

import type { Card, Lucky7Phase, ModifierEffect, NumberCard, PendingActionType, PlayerPublicState, PlayerStatus } from "@/games/lucky-7/contract";

export const LUCKY_7_BONUS = 15;

/** Short rules text for the in-game "Aturan Singkat" sheet (docs/02, docs/05 task 2.2), reused by the phone UI. */
export const QUICK_RULES = [
  "Giliran: HIT untuk menambah satu kartu angka, atau STAY untuk mengunci barismu ronde ini.",
  "Kalau barismu belum punya kartu angka, HIT berjalan otomatis dan STAY belum bisa dipilih.",
  "Kartu angka kembar membuatmu BUST dan kehilangan skor ronde, kecuali Unlucky 7 (membersihkan barismu) dan Lucky 13 (boleh dua kali).",
  "The Zero mengunci skor ronde ke 0 dan melarang STAY; HIT berjalan otomatis di giliranmu sampai kamu BUST atau mencapai Lucky 7.",
  "Negative Modifier dan kartu Action (Just One More, Flip Four, Swap, Steal, Discard) langsung dieksekusi ke target saat ditarik.",
  "Steal dan Swap bisa memindahkan kartu angka maupun Negative Modifier. Modifier yang pindah menempel pada pemilik barunya dan tidak pernah membuat BUST.",
  "Kumpulkan 7 kartu angka (Lucky 7) untuk bonus +15 dan mengakhiri ronde seketika.",
  "Ronde berakhir saat semua pemain STAY/BUST atau ada yang Lucky 7; game berakhir saat skor total seseorang mencapai target.",
] as const;

/** Sum of a player's number cards. The Zero card contributes 0 regardless of its own "value" field. */
export function numberSum(numberCards: readonly NumberCard[]): number {
  return numberCards.reduce((sum, card) => sum + card.value, 0);
}

/** True while the player's row holds an un-cleared Zero card (it locks the round score to 0 unless Lucky 7 is reached). */
export function hasZeroLock(numberCards: readonly NumberCard[]): boolean {
  return numberCards.some((card) => card.special === "ZERO");
}

export function isLucky7(numberCards: readonly NumberCard[]): boolean {
  return numberCards.length >= 7;
}

/** STAY needs a number card to lock in, and The Zero blocks it: otherwise the player must HIT, which the server does by itself (`autoHitAt`; docs/02 §1-2). */
export function canStay(numberCards: readonly NumberCard[]): boolean {
  return numberCards.length > 0 && !hasZeroLock(numberCards);
}

function applyModifiers(subtotal: number, modifierEffects: readonly ModifierEffect[]): number {
  const base = modifierEffects.includes("DIV_2") ? Math.floor(subtotal / 2) : subtotal;
  return modifierEffects.reduce((result, effect) => (effect === "DIV_2" ? result : result + Number(effect)), base);
}

/**
 * `roundScore` for a player straight from their public row (UI convenience): the engine only writes
 * `player.roundScore` once the round actually ends, so a live screen must compute its own estimate from the
 * cards on the table while the round is still running (the formula is identical either way).
 */
export function liveRoundScore(player: Pick<PlayerPublicState, "numberCards" | "modifiers" | "status">, brutalMode: boolean): number {
  const numberCards = player.numberCards.filter((card): card is NumberCard => card.kind === "NUMBER");
  const modifierEffects = player.modifiers.filter((card): card is Extract<Card, { kind: "MODIFIER" }> => card.kind === "MODIFIER").map((card) => card.effect);
  return roundScore(numberCards, modifierEffects, player.status, brutalMode);
}

/**
 * Round score for one player (docs/02 §3). The order of `modifierEffects` does not matter.
 * A BUSTed player's cards never count (their base is always 0): Standard Mode can't even target a BUST
 * player with a Negative Modifier, so their round score stays 0; Brutal Mode can, so it may go negative.
 * Standard Mode floors every other case at 0; Brutal Mode never floors (round scores may go negative).
 */
export function roundScore(numberCards: readonly NumberCard[], modifierEffects: readonly ModifierEffect[], status: PlayerStatus, brutalMode: boolean): number {
  if (status === "BUST") {
    if (!brutalMode) return 0;
    return applyModifiers(0, modifierEffects);
  }
  const lucky7 = isLucky7(numberCards);
  if (hasZeroLock(numberCards) && !lucky7) {
    // Standard: locked at 0 outright. Brutal: locked at 0 base, but still reduced by attached modifiers.
    return brutalMode ? applyModifiers(0, modifierEffects) : 0;
  }
  // Lucky 7 is a +15 bonus on top of the normal formula (docs/02 §3's "Bonus Lucky 7"), not a replacement for it;
  // reaching it also lifts The Zero's lock (docs/02 §3 "kecuali Lucky 7"), so the normal formula runs either way.
  const subtotal = applyModifiers(numberSum(numberCards), modifierEffects) + (lucky7 ? LUCKY_7_BONUS : 0);
  return brutalMode ? subtotal : Math.max(0, subtotal);
}

/**
 * True when adding `incoming` to `existing` busts the player: a duplicate number value, except Unlucky 7
 * (never busts; it clears the row instead, handled by the engine) and a second copy of value 13 when the
 * Lucky 13 card itself is one of the two 13s involved (a third 13 always busts, Lucky 13 or not). Docs/02 §1-2.
 */
export function wouldBust(existing: readonly NumberCard[], incoming: NumberCard): boolean {
  if (incoming.special === "UNLUCKY_7") return false;
  const duplicateCount = existing.filter((card) => card.value === incoming.value).length;
  if (duplicateCount === 0) return false;
  if (incoming.value === 13 && duplicateCount === 1) {
    const luckyInPlay = incoming.special === "LUCKY_13" || existing.some((card) => card.value === 13 && card.special === "LUCKY_13");
    if (luckyInPlay) return false;
  }
  return true;
}

/** Players eligible to receive a Negative Modifier: Standard excludes BUST players; Brutal includes everyone (docs/02 §3). */
export function validModifierTargets(players: readonly PlayerPublicState[], brutalMode: boolean): string[] {
  const pool = brutalMode ? players : players.filter((player) => player.status !== "BUST");
  return pool.map((player) => player.id);
}

/** Every face-up card in a row, numbers first: what Steal, Swap and Discard can take. */
export function rowCards(player: Pick<PlayerPublicState, "numberCards" | "modifiers">): Card[] {
  return [...player.numberCards, ...player.modifiers];
}

/**
 * Players eligible as an Action card's target: anyone not BUST, STAY included (docs/02 §2.2), regardless
 * of game mode. Steal's target must be an opponent ("lawan"); the other four Action kinds allow self-targeting.
 * Steal/Swap/Discard each additionally require the target to hold a card, number or modifier: picking a target
 * with nothing to pick from stalls the pending card-choice step with no way to resolve it.
 */
export function validActionTargets(players: readonly PlayerPublicState[], type: PendingActionType, actorId: string): string[] {
  const nonBust = players.filter((player) => player.status !== "BUST");
  const holders = nonBust.filter((player) => rowCards(player).length > 0);
  if (type === "STEAL") return holders.filter((player) => player.id !== actorId).map((player) => player.id);
  if (type === "SWAP" || type === "DISCARD") return holders.map((player) => player.id);
  return nonBust.map((player) => player.id);
}

/** What a player's row shows: banked total plus the round still on the table (it drops back on a BUST). */
export function scoreline(player: Pick<PlayerPublicState, "numberCards" | "modifiers" | "status" | "roundScore" | "totalScore">, phase: Lucky7Phase, brutalMode: boolean) {
  // Once the round is over, `totalScore` already includes it.
  if (phase === "ROUND_OVER" || phase === "GAME_OVER") return { total: player.totalScore, round: player.roundScore };
  const round = liveRoundScore(player, brutalMode);
  return { total: player.totalScore + round, round };
}
