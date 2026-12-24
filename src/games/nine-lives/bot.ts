/**
 * The computer player for Online Room: pure, no timing of its own and no I/O. It sees what a person in its seat
 * would see (its own hand and the public table), never another hand or the draw pile.
 */

import type { Card, NineLivesPublicState, NineLivesState, PublicPlayer } from "@/games/nine-lives/contract";
import { BUST_LIMIT, SUPER_STEAL_SELECT_MS } from "@/games/nine-lives/contract";
import { cardRank, totalAfter } from "@/games/nine-lives/deck";
import { applyNineLivesAction, autoPlayCard } from "@/games/nine-lives/engine/engine";

/** A bot "thinks" this long before it plays, so people can follow what it does. */
export const BOT_THINK_MS = 1500;

/** The player who has to act, or null (bust pause, game over). */
function actorOf(pub: NineLivesPublicState): PublicPlayer | null {
  const id = pub.phase === "PLAYING" ? pub.players[pub.currentTurnIndex]?.id
    : pub.phase === "SUPER_STEAL_SELECT" ? pub.activeSuperStealByPlayerId
    : null;
  return pub.players.find((player) => player.id === id) ?? null;
}

export const isBotTurn = (pub: NineLivesPublicState) => actorOf(pub)?.bot === true;

/**
 * When the server plays for the bot on the clock (server epoch ms), or null when a person has to act. Counted from
 * the start of the step, so a REVERSE hold (the turn starts in the future) is waited out.
 */
export function botTurnAt(pub: NineLivesPublicState): number | null {
  if (!isBotTurn(pub)) return null;
  if (pub.phase === "PLAYING") return pub.clockStartedAt ? Date.parse(pub.clockStartedAt) + BOT_THINK_MS : null;
  return pub.phaseDeadlineAt ? Date.parse(pub.phaseDeadlineAt) - SUPER_STEAL_SELECT_MS + BOT_THINK_MS : null;
}

/**
 * The safe card that leaves the next player the least room (the weaker card on a tie, keeping the strong ones);
 * with nothing safe, the same lowest card an expired clock would play.
 */
export function chooseBotCard(hand: readonly Card[], total: number): Card | null {
  const safe = hand.filter((card) => totalAfter(total, card) <= BUST_LIMIT);
  if (safe.length === 0) return autoPlayCard(hand, total);
  return [...safe].sort((a, b) => totalAfter(total, b) - totalAfter(total, a) || cardRank(a) - cardRank(b) || a.id.localeCompare(b.id))[0]!;
}

/** Plays the bot's card, or its Curi 9 pick (from the opponent with the most points); null when no bot is due. */
export function playBotTurn(state: NineLivesState, now: number): NineLivesState | null {
  const bot = actorOf(state.public);
  if (!bot?.bot) return null;
  if (state.public.phase === "PLAYING") {
    const card = chooseBotCard(state.secret.hands[bot.id] ?? [], state.public.currentTotal);
    return card ? applyNineLivesAction(state, { type: "play-card", playerId: bot.id, cardId: card.id }, { now }) : null;
  }
  const points = (id: string) => state.public.players.find((player) => player.id === id)?.scoreCount ?? 0;
  const target = [...state.public.stealTargetIds].sort((a, b) => points(b) - points(a))[0];
  return target ? applyNineLivesAction(state, { type: "pick-steal-target", playerId: bot.id, targetPlayerId: target }, { now }) : null;
}
