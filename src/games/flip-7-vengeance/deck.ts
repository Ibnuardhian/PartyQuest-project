/** Deck builder and shuffle/draw helpers. Composition: docs/02-game-rules-and-deck.md §1 (108 cards, verified against docs/source/PRD.md §3.1). */

import type { ActionKind, Card, ModifierEffect } from "@/games/flip-7-vengeance/contract";
import { ACTION_KINDS, MODIFIER_EFFECTS } from "@/games/flip-7-vengeance/contract";
import { secureRandom } from "@/games/flip-7-vengeance/pcg";

let counter = 0;
function nextId(prefix: string) {
  counter += 1;
  return `${prefix}-${counter}`;
}

/** Resets the id counter so a fresh `buildDeck()` call is deterministic across tests. */
export function resetCardIds() {
  counter = 0;
}

function numberCard(value: number, special: "ZERO" | "UNLUCKY_7" | "LUCKY_13" | null = null): Card {
  return { kind: "NUMBER", id: nextId("n"), value, special };
}

function modifierCard(effect: ModifierEffect): Card {
  return { kind: "MODIFIER", id: nextId("m"), effect };
}

function actionCard(action: ActionKind): Card {
  return { kind: "ACTION", id: nextId("a"), action };
}

/** docs/02 §1: 2 copies of each of the 5 Action kinds, 10 Action cards total. */
export const ACTION_CARD_COUNT = 2;

/** The full official 108-card deck: 92 number cards (0-13), 6 Negative Modifiers, 10 Action cards. */
export function buildDeck(): Card[] {
  const cards: Card[] = [];
  cards.push(numberCard(0, "ZERO"));
  for (let value = 1; value <= 6; value += 1) for (let i = 0; i < value; i += 1) cards.push(numberCard(value));
  cards.push(numberCard(7, "UNLUCKY_7"));
  for (let i = 0; i < 6; i += 1) cards.push(numberCard(7));
  for (let value = 8; value <= 12; value += 1) for (let i = 0; i < value; i += 1) cards.push(numberCard(value));
  cards.push(numberCard(13, "LUCKY_13"));
  for (let i = 0; i < 12; i += 1) cards.push(numberCard(13));
  for (const effect of MODIFIER_EFFECTS) cards.push(modifierCard(effect));
  for (const action of ACTION_KINDS) for (let i = 0; i < ACTION_CARD_COUNT; i += 1) cards.push(actionCard(action));
  return cards;
}

/** Fisher-Yates over a PCG stream (`pcg.ts`); tests pass their own `random` to stay deterministic. */
export function shuffle<T>(items: readonly T[], random: () => number = secureRandom()): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Composition check used by `deck.test.ts`: 108 cards total, 92 number + 6 modifier + 10 action, one Zero/Unlucky7/Lucky13 each. */
export function deckComposition(cards: readonly Card[]) {
  const numbers = cards.filter((card): card is Extract<Card, { kind: "NUMBER" }> => card.kind === "NUMBER");
  const modifiers = cards.filter((card) => card.kind === "MODIFIER");
  const actions = cards.filter((card): card is Extract<Card, { kind: "ACTION" }> => card.kind === "ACTION");
  return {
    total: cards.length,
    numberCards: numbers.length,
    modifierCards: modifiers.length,
    actionCards: actions.length,
    zeros: numbers.filter((card) => card.special === "ZERO").length,
    unlucky7s: numbers.filter((card) => card.special === "UNLUCKY_7").length,
    lucky13s: numbers.filter((card) => card.special === "LUCKY_13").length,
    actionCounts: ACTION_KINDS.map((kind) => actions.filter((card) => card.action === kind).length),
  };
}

/**
 * Draws one card, reshuffling the discard pile into a fresh draw pile first if the draw pile is empty
 * (docs/02 §1 footer, applies mid-Flip-Four too per decision F4). Returns null only when both piles are empty.
 */
export function drawCard(drawPile: Card[], discardPile: Card[], random: () => number = secureRandom()): { card: Card | null; drawPile: Card[]; discardPile: Card[] } {
  let draw = drawPile;
  let discard = discardPile;
  if (draw.length === 0 && discard.length > 0) {
    draw = shuffle(discard, random);
    discard = [];
  }
  if (draw.length === 0) return { card: null, drawPile: draw, discardPile: discard };
  const [card, ...rest] = draw;
  return { card, drawPile: rest, discardPile: discard };
}
