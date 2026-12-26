/** Pure: what the selected hand cards would do, and the move they make once every choice is filled in. */

import { CARDS, CARD_TYPES, copiesIn, type Card, type CardType, type ProfileId } from "../cards";
import type { ExplodingCatMove, ExplodingCatView } from "../contract";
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
export function requestable(profile: ProfileId, imploding = false, streaking = false): CardType[] {
  return CARD_TYPES.filter((type) => type !== "bomb" && type !== "imploding" && type !== "burnt-charm" && copiesIn(profile, type, imploding, streaking) > 0);
}

/** The one open card group: the tapped one, else the first. `null` means the player closed them all. */
export function shownGroup(names: readonly string[], tapped: string | null | undefined): string | null {
  if (tapped === null) return null;
  return tapped && names.includes(tapped) ? tapped : names[0] ?? null;
}

const CARD_GROUPS: ReadonlyArray<[string, (type: CardType) => boolean]> = [
  ["Penyelamat", (type) => type === "defuse" || type === "nope" || type === "gold-charm" || type === "streaking"],
  ["Serang dan hindari", (type) => ["attack", "targeted-attack", "skip", "super-skip", "reverse", "favor", "mark", "curse"].includes(type)],
  ["Intip dan atur deck", (type) => ["see-3", "see-5", "reveal-3", "alter-3", "alter-5", "shuffle", "swap-ends", "catomic", "garbage", "draw-bottom"].includes(type)],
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

/** `list` with the item at `from` moved to `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/**
 * The display order of the hand: cards that stayed keep their places, gone ones drop out, and new ones slip in at a
 * random place (so a fresh hand comes out shuffled, the Defuse with it). `random` returns a number in [0, 1).
 */
export function mergeHand(order: readonly string[], handIds: readonly string[], random: () => number): string[] {
  const next = order.filter((id) => handIds.includes(id));
  for (const id of handIds) if (!next.includes(id)) next.splice(Math.floor(random() * (next.length + 1)), 0, id);
  return next;
}

/** What dragging or double tapping `cardId` plays: it joins the picked cards when together they are a play, else it goes alone. */
export function playSet(hand: readonly Card[], selected: readonly string[], cardId: string): string[] {
  const ids = selected.includes(cardId) ? [...selected] : [...selected, cardId];
  const cards = ids.flatMap((id) => hand.filter((card) => card.id === id));
  // A picked card can have left the hand since (stolen), so only the ids still held are sent on.
  return draftOf(cards, null) ? cards.map((card) => card.id) : [cardId];
}

export interface Tap {
  id: string;
  at: number;
  x: number;
  y: number;
  /** `gestureKey` when this tap landed. */
  moment: string;
  /** What was picked before this tap, so a double tap acts on that and not on the tap's own toggle. */
  before: string[];
}

export const DOUBLE_TAP_MS = 350;

/**
 * What a drag or a double tap was aimed at: phase, whose decision, and the play with its Nope count. A gesture that
 * ends under another key than it began with is ignored, or a card would do something the player never saw.
 */
export function gestureKey({ public: table, waitingOnId }: Pick<ExplodingCatView, "public" | "waitingOnId">): string {
  return `${table.phase}:${waitingOnId}:${table.turnsOwed}:${table.pending?.id ?? ""}:${table.pending?.nopes ?? ""}`;
}

/**
 * Whether `next` completes a double tap: it stays in the same spot, even when the first tap moved the card away. Another
 * spot on the same card is a second pick, because a popped card covers its neighbours.
 */
export function isDoubleTap(last: Tap | null, next: Omit<Tap, "before">): boolean {
  if (!last || next.moment !== last.moment || next.at - last.at > DOUBLE_TAP_MS) return false;
  // A keyboard click has no place (0, 0).
  if (next.x === 0 && next.y === 0) return last.id === next.id;
  return Math.hypot(next.x - last.x, next.y - last.y) < 16;
}

const DRAG_SLOP = 10;
const PLAY_LIFT = 48;

/** A drag inside the hand reorders it; lifting the card out of the hand (upward, past `above`) plays it. */
export function dragMode(dx: number, dy: number, above = 0): "tap" | "reorder" | "play" {
  if (dy <= -PLAY_LIFT - above) return "play";
  return Math.hypot(dx, dy) < DRAG_SLOP ? "tap" : "reorder";
}

/** Narrower cards for a longer hand. */
export const fanCardWidth = (count: number) => (count > 14 ? 64 : count > 9 ? 72 : 84);

/**
 * Left edge of each card of a fan that always fits `width` (later cards lie on top). With `focus` set, the cards
 * after it start where it ends, so it shows completely.
 */
export function fanLayout(count: number, width: number, card: number, focus: number | null = null): number[] {
  const step = count > 1 ? Math.min(card + 4, (width - card) / (count - 1)) : 0;
  const left = (width - card - step * (count - 1)) / 2;
  const base = Array.from({ length: count }, (_, index) => left + index * step);
  if (focus === null || focus < 0 || focus >= count - 1 || step >= card) return base;
  const after = count - 1 - focus;
  const tight = Math.min(step, Math.max(0, width - 2 * card) / Math.max(1, count - 2));
  const at = Math.max(focus * tight, Math.min(base[focus]!, width - 2 * card - (after - 1) * tight));
  const start = at + card;
  const gap = after > 1 ? Math.min(step, (width - card - start) / (after - 1)) : 0;
  return base.map((_, index) => (index <= focus ? (focus ? (index * at) / focus : at) : start + (index - focus - 1) * gap));
}

/** How far the front row of a two-row hand sits below the back one; what stays visible of the back row. */
export const FAN_ROW = 62;
const ONE_ROW_MAX = 11;
/** From this hand width (a desktop) the cards are larger and share one row while each keeps `WIDE_STRIP` showing. */
export const WIDE_HAND = 700;
export const WIDE_CARD = 120;
const WIDE_STRIP = 30;

/** A card's place in the hand: row 0 is the top (back) row. */
export interface Slot {
  row: number;
  left: number;
}

/** A long hand takes two overlapping fans, so each card keeps a strip wide enough to tap. `height` is the whole hand's. */
export function handLayout(count: number, width: number, focus: number | null = null): { card: number; rows: number; height: number; slots: Slot[] } {
  const wide = width >= WIDE_HAND;
  const rows = count > (wide ? Math.floor((width - WIDE_CARD) / WIDE_STRIP) + 1 : ONE_ROW_MAX) ? 2 : 1;
  const first = Math.ceil(count / rows);
  const card = wide ? WIDE_CARD : fanCardWidth(first);
  const slots = [first, count - first].slice(0, rows).flatMap((size, row) => {
    const offset = row * first;
    const within = focus !== null && focus >= offset && focus < offset + size ? focus - offset : null;
    return fanLayout(size, width, card, within).map((left) => ({ row, left }));
  });
  // Every card is 5:7, like its art.
  return { card, rows, height: Math.ceil((card * 7) / 5) + (rows - 1) * FAN_ROW, slots };
}

/** The place a card dragged by (dx, dy) from `from` would take: the nearest one in the row it was moved to. */
export function dropIndex(slots: readonly Slot[], from: number, dx: number, dy: number): number {
  const row = Math.max(0, Math.min(slots.at(-1)!.row, slots[from]!.row + Math.round(dy / FAN_ROW)));
  const x = slots[from]!.left + dx;
  return slots.reduce((best, slot, index) => (slot.row === row && (slots[best]!.row !== row || Math.abs(slot.left - x) < Math.abs(slots[best]!.left - x)) ? index : best), from);
}
