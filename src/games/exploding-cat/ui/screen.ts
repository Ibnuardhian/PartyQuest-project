/** Pure decisions of the phone screen: which one sheet is on top, and what the Nope window says. */

import { CARDS, type Card } from "../cards";
import type { Phase, PublicState } from "../engine/engine";

/** Decisions that open their own sheet for the player they wait on. */
const DECISION_PHASES: readonly Phase[] = ["defuse", "reinsert", "alter", "heck", "duel-place", "duel-swap"];

export type TopSheet = "decision" | "nope" | "peek" | "panel" | null;

/** Only one sheet at a time, so nothing optional ever covers something that runs on a clock. */
export function topSheet({ phase, mine, nope, peek, panel }: { phase: Phase; mine: boolean; nope: boolean; peek: boolean; panel: boolean }): TopSheet {
  if (mine && DECISION_PHASES.includes(phase)) return "decision";
  if (nope) return "nope";
  // A Favor is answered from the hand itself, which a sheet would cover.
  if (mine && phase === "favor") return null;
  return peek ? "peek" : panel ? "panel" : null;
}

/** One card per title that can answer a bomb: two Defuses are one choice, the gold charm is another. */
export function defuseCards(hand: readonly Card[]): Card[] {
  return ["defuse", "gold-charm"].flatMap((type) => hand.find((card) => card.type === type) ?? []);
}

const COMBO_LABEL = { pair: "Kombo kembar 2", triple: "Kombo kembar 3", five: "Kombo 5 berbeda" } as const;
export const comboLabel = (combo: keyof typeof COMBO_LABEL) => COMBO_LABEL[combo];

/** Where a card slipped back under `gap` cards lands, for a pile of `count` cards (`count` + 1 places). */
export function positionLabel(gap: number, count: number): string {
  const place = `posisi ${gap + 1} dari ${count + 1}`;
  const end = gap <= 0 ? "Paling atas" : gap >= count ? "Paling bawah" : null;
  return end ? `${end} (${place})` : `P${place.slice(1)}`;
}

/** What is being played, with everything public about it: target, card asked for or taken, and the latest Nope. */
export function describePending(table: Pick<PublicState, "pending" | "discardPile">, nameOf: (id: string) => string): string {
  const { pending } = table;
  if (!pending) return "";
  const name = pending.type ? CARDS[pending.type].name : comboLabel(pending.combo!);
  const taken = table.discardPile.find((card) => card.id === pending.discardId);
  const detail = pending.named ? `, meminta ${CARDS[pending.named].name}` : taken ? `, mengambil ${CARDS[taken.type].name}` : "";
  const noper = pending.lastNoperId ? ` Nope terakhir dari ${nameOf(pending.lastNoperId)}.` : "";
  return `${nameOf(pending.actorId)} memainkan ${name}${detail}${pending.targetId ? ` ke ${nameOf(pending.targetId)}` : ""}.${noper}`;
}
