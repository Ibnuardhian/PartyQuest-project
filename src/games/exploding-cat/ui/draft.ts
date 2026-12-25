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

/** Card names a triple may ask for in this edition. */
export function requestable(profile: ProfileId): CardType[] {
  return CARD_TYPES.filter((type) => type !== "bomb" && type !== "burnt-charm" && copiesIn(profile, type) > 0);
}
