/** Pure decisions of the phone screen: which one sheet is on top, and the lines it says. */

import { CARDS, type Card } from "../cards";
import type { ExplodingCatView } from "../contract";
import type { Loss, Phase, PublicState, Receipt } from "../engine/engine";

/** Decisions that open their own sheet for the player they wait on. */
const DECISION_PHASES: readonly Phase[] = ["pick", "defuse", "reinsert", "alter", "heck", "duel-place", "duel-swap"];

export type TopSheet = "decision" | "peek" | "panel" | null;

/** Only one sheet at a time, so nothing optional ever covers something that runs on a clock. */
export function topSheet({ phase, mine, nope, peek, panel }: { phase: Phase; mine: boolean; nope: boolean; peek: boolean; panel: boolean }): TopSheet {
  if (mine && DECISION_PHASES.includes(phase)) return "decision";
  // The Nope button sits on the page and runs on a clock: nothing optional may cover it.
  if (nope) return null;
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

/**
 * Whether a look at the top cards counts as unseen again, even with the same cards: the peek is gone, or this
 * player's own "See the Future" has just taken effect.
 */
export function forgetsPeek(before: PublicState["pending"], next: Pick<ExplodingCatView, "peek" | "meId"> & { public: Pick<PublicState, "pending"> }): boolean {
  if (!next.peek) return true;
  return before?.actorId === next.meId && before.type === "see-3" && before.nopes % 2 === 0 && next.public.pending?.id !== before.id;
}

/** Whether a received card is news. `known` is undefined on the first view, which only records what is there. */
export function announces(known: string | null | undefined, key: string | null): boolean {
  return known !== undefined && key !== null && key !== known;
}

/** The notice for a received card; a hidden hand keeps the card's name to itself. */
export function receivedNotice(got: Receipt, hidden: boolean, nameOf: (id: string) => string): { line: string; name: string } {
  return { line: receivedLine(got, nameOf), name: hidden ? "satu kartu" : CARDS[got.card.type].name };
}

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

/** What pressing the Nope button does right now. */
export function nopeLine(pending: NonNullable<PublicState["pending"]>, meId: string, nameOf: (id: string) => string): string {
  const card = pending.type ? CARDS[pending.type].name : comboLabel(pending.combo!);
  const whose = pending.actorId === meId ? "milikmu" : `milik ${nameOf(pending.actorId)}`;
  return pending.nopes % 2 === 1 ? `Nope memulihkan ${card} ${whose} yang sedang dibatalkan.` : `Nope membatalkan ${card} ${whose}.`;
}

/** The heading over a card that just reached this hand. */
export function receivedLine({ how, fromId }: Pick<Receipt, "how" | "fromId">, nameOf: (id: string) => string): string {
  if (how === "draw") return "Kamu menarik";
  if (how === "discard") return "Diambil dari tumpukan buang";
  return how === "favor" ? `${nameOf(fromId!)} memberimu` : `Kamu mengambil dari ${nameOf(fromId!)}`;
}

// The danger meter's counting is shared with the bot, so it lives in the rules.
export { bombsInPile, dangerPercent, drawRisk } from "../rules";

/** The notice for a card another player took; a hidden hand keeps the card's name to itself. */
export function lostNotice(lost: Loss, hidden: boolean, nameOf: (id: string) => string): { line: string; name: string; tail: string } {
  const other = nameOf(lost.byId);
  const name = hidden ? "satu kartu" : CARDS[lost.card.type].name;
  return lost.how === "favor" ? { line: "Kamu memberi", name, tail: `ke ${other}` } : { line: `${other} mengambil`, name, tail: "darimu" };
}

/** How hot the attack fire burns: none for a single turn, then 2-3, 4-5, and 6 or more draws still owed. */
export function fireLevel(turnsOwed: number): 0 | 1 | 2 | 3 {
  return turnsOwed >= 6 ? 3 : turnsOwed >= 4 ? 2 : turnsOwed >= 2 ? 1 : 0;
}

export type GapPreset = "top" | "middle" | "bottom" | "random";

/** The gap a reinsert button stands for, in a pile of `count` cards. `random` returns a number in [0, 1). */
export function reinsertGap(preset: GapPreset, count: number, random: () => number = Math.random): number {
  if (preset === "top") return 0;
  if (preset === "bottom") return count;
  return preset === "middle" ? Math.floor(count / 2) : Math.floor(random() * (count + 1));
}

/** Who got what once both Armageddon charms are face up. */
export function duelLine(duel: NonNullable<PublicState["lastDuel"]>, nameOf: (id: string) => string): string {
  return `${duel.swapped ? "Ditukar" : "Tidak ditukar"}. ${nameOf(duel.goldHolderId)} mendapat Godcat, ${nameOf(duel.burntHolderId)} mendapat Devilcat.`;
}
