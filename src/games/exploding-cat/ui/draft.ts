/** Pure: what the selected hand cards would do, and the move they make once every choice is filled in. */

import { CARDS, CARD_TYPES, copiesIn, type Card, type CardType, type ProfileId } from "../cards";
import type { ExplodingCatMove } from "../contract";
import { choicesNeeded, type Choice } from "../engine/engine";
import { comboOf, type Combo } from "../rules";

export interface Draft {
  combo: Combo | null;
  /** The card's title, or what the gold charm imitates; null for a combo or while the charm has no title yet. */
  type: CardType | null;
  /** The gold charm alone: the player has to say which card it is. */
  needsMimic: boolean;
  needs: (keyof Choice)[];
}

/** Null when the selection is not a play (nothing, a lone cat card, Nope, or an invalid set). */
export function draftOf(cards: readonly Card[], mimic: CardType | null): Draft | null {
  const combo = comboOf(cards.map((card) => card.type));
  if (combo) return { combo, type: null, needsMimic: false, needs: choicesNeeded({ type: null, combo }) };
  if (cards.length !== 1) return null;
  const card = cards[0]!;
  const needsMimic = card.type === "gold-charm";
  const type = needsMimic ? mimic : card.type;
  if (needsMimic && !type) return { combo: null, type: null, needsMimic, needs: [] };
  if (CARDS[type!].timing !== "turn") return null;
  return { combo: null, type, needsMimic, needs: choicesNeeded({ type, combo: null }) };
}

/** The request for this draft, or null while something is still missing. Choices the play does not take are dropped. */
export function moveOf(draft: Draft, cards: readonly Card[], choice: Choice): ExplodingCatMove | null {
  if (draft.needs.some((key) => !choice[key])) return null;
  const wanted = Object.fromEntries(draft.needs.map((key) => [key, choice[key]])) as Choice;
  if (draft.combo) return { type: "combo", cardIds: cards.map((card) => card.id), ...wanted };
  if (!draft.type) return null;
  return { type: "play", cardId: cards[0]!.id, ...(draft.needsMimic && { as: draft.type }), ...wanted };
}

/** The hand with equal cards side by side, in registry order. Derived on every render, so new cards fall into place. */
export function sortHand(hand: readonly Card[]): Card[] {
  return [...hand].sort((a, b) => CARD_TYPES.indexOf(a.type) - CARD_TYPES.indexOf(b.type));
}

/** Ids of the unpicked cards that would grow a picked cat card into a combo. A hint only. */
export function partnersOf(picked: readonly Card[], hand: readonly Card[]): Set<string> {
  if (!picked.some((card) => card.type.startsWith("cat-") && card.type !== "cat-feral")) return new Set();
  const types = picked.map((card) => card.type);
  return new Set(hand.filter((card) => !picked.some((other) => other.id === card.id) && comboOf([...types, card.type])).map((card) => card.id));
}

/** Card names a triple may ask for in this edition. */
export function requestable(profile: ProfileId): CardType[] {
  return CARD_TYPES.filter((type) => type !== "bomb" && type !== "burnt-charm" && copiesIn(profile, type) > 0);
}

/** The one open card group: the tapped one, else the first. `null` means the player closed them all. */
export function shownGroup(names: readonly string[], tapped: string | null | undefined): string | null {
  if (tapped === null) return null;
  return tapped && names.includes(tapped) ? tapped : names[0] ?? null;
}

const CARD_GROUPS: ReadonlyArray<[string, (type: CardType) => boolean]> = [
  ["Penyelamat", (type) => type === "defuse" || type === "nope" || type === "gold-charm"],
  ["Serang dan hindari", (type) => ["attack", "targeted-attack", "skip", "favor"].includes(type)],
  ["Intip dan atur deck", (type) => ["see-3", "reveal-3", "alter-3", "shuffle", "draw-bottom"].includes(type)],
  ["Kucing", (type) => type.startsWith("cat-")],
  ["Lainnya", () => true],
];

/** Items under the first group that takes their card type, in group order; empty groups are left out. */
export function groupCards<T extends { type: CardType }>(items: readonly T[]): [string, T[]][] {
  const groupOf = (type: CardType) => CARD_GROUPS.find(([, takes]) => takes(type))![0];
  return CARD_GROUPS.flatMap(([name]): [string, T[]][] => {
    const inGroup = items.filter((item) => groupOf(item.type) === name);
    return inGroup.length ? [[name, inGroup]] : [];
  });
}

/** One card per title, the newest: two copies of a card are the same choice. */
export function onePerType(pile: readonly Card[]): Card[] {
  return [...new Map(pile.map((card) => [card.type, card])).values()];
}
