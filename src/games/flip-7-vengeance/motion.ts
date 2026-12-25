/**
 * Timing and replay of the public card log (`Flip7PublicState.events`). Pure, and shared by the adapter (when may
 * the automatic HIT fire) and the screens (when does each card move), so both agree on how long an animation is.
 */

import type { CardMove, Flip7PublicState, MotionEvent, NumberCard, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { canStay } from "@/games/flip-7-vengeance/rules";

/** How far ahead of the server's clock an event starts, so every screen has it by then. */
export const LEAD_MS = 300;
export const FLIGHT_MS = 450;
export const STEP_GAP_MS = 150;
/** The bust card lies open next to its duplicate this long, then the row closes and only later the score drops. */
export const BUST_HOLD_MS = 1500;
export const BUST_CLOSE_MS = 500;
/** A turn where STAY is not allowed (no number card, or The Zero) HITs by itself after this long. */
export const AUTO_HIT_MS = 1200;
/** A bot "thinks" this long before it plays, so people can follow what it does. */
export const BOT_THINK_MS = 1500;

/** Moves grouped by the moment they happen. */
export function stepsOf(moves: readonly CardMove[]): CardMove[][] {
  const steps: CardMove[][] = [];
  for (const move of moves) {
    if (move.together && steps.length > 0) steps[steps.length - 1]!.push(move);
    else steps.push([move]);
  }
  return steps;
}

export const stepMs = (step: readonly CardMove[]) => FLIGHT_MS + (step.some((move) => move.bust) ? BUST_HOLD_MS + BUST_CLOSE_MS : 0);

export function eventMs(moves: readonly CardMove[]): number {
  const steps = stepsOf(moves);
  return steps.reduce((sum, step) => sum + stepMs(step), Math.max(0, steps.length - 1) * STEP_GAP_MS);
}

/** When the last logged animation ends (events play one after another); 0 with an empty log. */
export function motionEndsAt(events: readonly MotionEvent[] = []): number {
  return events.reduce((end, event) => (event.startAt === null ? end : Math.max(end, event.startAt) + eventMs(event.moves)), 0);
}

/** True when the card stays in the destination row: not an Action card, and not a Modifier that still needs a target. */
export function joinsRow(move: CardMove): boolean {
  if (move.bust || move.to === "discard") return false;
  return move.card.kind === "NUMBER" || (move.card.kind === "MODIFIER" && move.from !== "deck");
}

/**
 * True when a player keeps the card in front of them without it counting yet: an Action card until it is used up,
 * or a drawn Modifier until its target is picked (or its turn in the Flip Four queue comes).
 */
export function isHeld(move: CardMove): boolean {
  if (move.to === "discard") return false;
  return move.card.kind === "ACTION" || (move.card.kind === "MODIFIER" && move.from === "deck");
}

export interface HeldCard { playerId: string; card: CardMove["card"] }

/** The held cards of a table at rest. */
export function heldOf(pub: Flip7PublicState): HeldCard[] {
  const pending = pub.pendingAction;
  return [
    ...(pending ? [{ playerId: pending.actorId, card: pending.card }] : []),
    ...(pub.deferredQueue ?? []).map((item) => ({ playerId: item.actorId, card: item.card })),
  ];
}

/** The held cards after one move has landed. */
export function moveHeld(held: readonly HeldCard[], move: CardMove): HeldCard[] {
  const rest = held.filter((item) => item.card.id !== move.card.id);
  return isHeld(move) ? [...rest, { playerId: move.to, card: move.card }] : rest;
}

/** The rows after one move has landed. */
export function applyMove(pub: Flip7PublicState, move: CardMove): Flip7PublicState {
  return {
    ...pub,
    // The pile shows a card as soon as it lands, not only when the whole event is over.
    ...(move.to === "discard" ? { topDiscard: move.card, discardPileCount: pub.discardPileCount + 1 } : {}),
    players: pub.players.map((player) => {
      if (player.id !== move.from && player.id !== move.to) return player;
      let { numberCards, modifiers } = player;
      if (player.id === move.from) {
        numberCards = numberCards.filter((card) => card.id !== move.card.id);
        modifiers = modifiers.filter((card) => card.id !== move.card.id);
      }
      if (player.id === move.to && joinsRow(move)) {
        if (move.card.kind === "NUMBER") numberCards = [...numberCards, move.card];
        else modifiers = [...modifiers, move.card];
      }
      return { ...player, numberCards, modifiers };
    }),
  };
}

/**
 * When the current player's automatic HIT is due (server epoch ms), or null when they may choose. Counted from the
 * later of the turn's start and the last operation (the only player left keeps the same turn), and never before the
 * animation on screen, a bust reveal included, has finished.
 */
export function autoHitAt(pub: Flip7PublicState): number | null {
  if (pub.phase !== "DRAWING" || pub.pendingAction) return null;
  const current = pub.players[pub.currentPlayerIndex];
  if (!current || current.status !== "ACTIVE" || canStay(current.numberCards as NumberCard[])) return null;
  const startAt = pub.events?.at(-1)?.startAt;
  const turnStart = Math.max(pub.actorSince ?? 0, startAt ? startAt - LEAD_MS : 0);
  return Math.max(turnStart + AUTO_HIT_MS, motionEndsAt(pub.events) + STEP_GAP_MS);
}

/** The player who has to decide next, or null when nobody is on the clock. */
export function actorOf(pub: Flip7PublicState): PlayerPublicState | null {
  const id = pub.phase === "DRAWING" ? pub.players[pub.currentPlayerIndex]?.id
    : pub.phase === "PENDING_BRUTAL_FLIP7_CHOICE" ? pub.pendingBrutalFlip7?.playerId
    : pub.phase === "PENDING_TARGET_PLAYER" || pub.phase === "PENDING_TARGET_CARD" ? pub.pendingAction?.actorId
    : undefined;
  return pub.players.find((player) => player.id === id) ?? null;
}

/** When the server plays for a bot on the clock (server epoch ms), or null when a person has to decide. */
export function botTurnAt(pub: Flip7PublicState): number | null {
  if (!actorOf(pub)?.bot) return null;
  const startAt = pub.events?.at(-1)?.startAt;
  const since = Math.max(pub.actorSince ?? 0, startAt ? startAt - LEAD_MS : 0);
  return Math.max(since + BOT_THINK_MS, motionEndsAt(pub.events) + STEP_GAP_MS);
}

/** The next moment the server has something to do by itself, so a phone knows when to ask for the view. */
export const serverTurnAt = (pub: Flip7PublicState): number | null => botTurnAt(pub) ?? autoHitAt(pub);
