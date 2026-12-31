/** Pure decisions of the phone screen: which one sheet is on top, and the lines it says. */

import { CARDS, type Card, type CardType } from "../cards";
import type { ExplodingCatView } from "../contract";
import { cardActsAsNope, cardSaves, seatAfter } from "../engine/engine";
import type { LogEvent, LogKind, Loss, Phase, PublicState, Receipt } from "../engine/engine";
import type { Draft } from "./draft";
import { recipeFor } from "../recipes";
import { inDeck } from "../rules";

/** Decisions that open their own sheet for the player they wait on. */
const DECISION_PHASES: readonly Phase[] = ["pick", "defuse", "reinsert", "alter", "heck", "duel-place", "duel-swap", "garbage", "bury", "dig", "revive"];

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

/** The Nope dialog: not while the "Kamu terkena" pop-up asks the same, nor while this player's answer is on its way. */
export function nopeDialogOpen({ canNope, hitOpen, answering }: { canNope: boolean; hitOpen: boolean; answering: boolean }): boolean {
  return canNope && !hitOpen && !answering;
}

/** The "you are out" pop-up: it waits for any other sheet, a leave vote, and the Nope button of a dead player. */
export function outOpen({ boom, over, out, leave, sheet, nope }: { boom: boolean; over: boolean; out: boolean; leave: boolean; sheet: TopSheet; nope: boolean }): boolean {
  return boom && !over && out && !leave && !nope && sheet === null;
}

/** One card per title that can answer a bomb: two Defuses are one choice, the gold charm is another. `under` and `ownTurn` decide a Clone. */
export function defuseCards(hand: readonly Card[], under?: CardType, ownTurn = false): Card[] {
  return (["defuse", "zombie", "gold-charm", "clone"] as const).flatMap((type) => (cardSaves(type, under, ownTurn) ? hand.find((card) => card.type === type) ?? [] : []));
}

/** The card that answers a Nope window: a Nope, else a Clone lying over one on its holder's own turn. */
export function nopeCard(hand: readonly Card[], under: CardType | undefined, ownTurn: boolean): Card | undefined {
  return hand.find((card) => card.type === "nope") ?? hand.find((card) => cardActsAsNope(card.type, under, ownTurn));
}

/** How urgent a visible countdown looks. A Nope window lasts only seconds, so it turns critical later. */
export function timerState(seconds: number, nopeWindow: boolean): "" | "is-warn" | "is-critical" {
  if (seconds <= (nopeWindow ? 1 : 5)) return "is-critical";
  return seconds <= (nopeWindow ? 3 : 10) ? "is-warn" : "";
}

/** Milliseconds the turn is still held after a Zombie Kitten put the Cats back. */
export function holdLeft({ phase, holdUntil }: Pick<PublicState, "phase" | "holdUntil">, serverNow: number): number {
  return phase === "turn" ? Math.max(0, (holdUntil ?? 0) - serverNow) : 0;
}

/** Why this play cannot be made now, from what the player may see; null when it can. The server decides for real. */
export function playBlocked(next: Draft | null, { public: table, meId, foreseeable }: Pick<ExplodingCatView, "public" | "meId" | "foreseeable">, held = false): string | null {
  if (!next) return null;
  if (held && !next.anytime) return "Giliran ditahan sebentar setelah Zombie Kitten.";
  if (next.type === "armageddon" && table.playmat.length < 2) return "Armageddon butuh Godcat dan Devilcat di alas.";
  if (next.combo === "five" && table.discardPile.length === 0) return "Tumpukan buang masih kosong.";
  if (next.type === "bury" && table.players.find((player) => player.id === meId)?.takeThat) return "Ada I'll Take That di depanmu.";
  if (next.type === "tower" && (table.stash?.ownerId || !table.stash?.count)) return "Mahkota sudah dipakai.";
  if ((next.type === "attack-dead" || next.type === "grave-robber" || next.type === "feed-dead") && table.players.every((player) => player.alive)) return "Belum ada pemain yang gugur.";
  if (next.type === "clairvoyance" && !foreseeable) return "Belum ada Zombie Kitten yang bisa diintip.";
  return null;
}

/** Turns an attack still in its Nope window would leave its victim with. */
export function attackTurns({ attacked, turnsOwed, players }: Pick<PublicState, "attacked" | "turnsOwed" | "players">, type: CardType | null): number {
  const added = type === "attack-dead" ? 3 * players.filter((player) => !player.alive).length : 2;
  return (attacked ? turnsOwed : 0) + added;
}

/** What "Clairvoyance" showed, counted from the top (1). */
export function sightLine({ positions, count }: NonNullable<ExplodingCatView["sight"]>): string {
  const places = [...positions].sort((a, b) => a - b).map((position) => position + 1);
  if (places.length === 0) return "Tidak ada Cat selipan yang tersisa di tumpukan.";
  const list = places.length === 1 ? `${places[0]}` : `${places.slice(0, -1).join(", ")} dan ${places.at(-1)}`;
  return `Cat yang diselipkan ada di posisi ${list} dari ${count} kartu.\n(1 = teratas)`;
}

const COMBO_LABEL = { pair: "Kombo kembar 2", triple: "Kombo kembar 3", five: "Kombo 5 berbeda" } as const;
export const comboLabel = (combo: keyof typeof COMBO_LABEL) => COMBO_LABEL[combo];

/**
 * Whether a look at the top cards counts as unseen again, even with the same cards: the peek is gone, or this
 * player's own "See the Future" has just taken effect.
 */
export function forgetsPeek(before: PublicState["pending"], next: Pick<ExplodingCatView, "peek" | "meId"> & { public: Pick<PublicState, "pending"> }): boolean {
  if (!next.peek) return true;
  return before?.actorId === next.meId && (before.type === "see-3" || before.type === "see-5") && before.nopes % 2 === 0 && next.public.pending?.id !== before.id;
}

/** Whether a received card is news. `known` is undefined on the first view, which only records what is there. */
export function announces(known: string | null | undefined, key: string | null): boolean {
  return known !== undefined && key !== null && key !== known;
}

/** The notice for a received card. It names the card also while the hand is hidden: it is the news itself. */
export function receivedNotice(got: Receipt, nameOf: (id: string) => string): { line: string; name: string } {
  // A drawn Exploding Cat that did not go off is the Streaking Cat's secret.
  const hidden = (got.how === "draw" || got.how === "take-that") && got.card.type === "bomb";
  return { line: hidden ? "Diam-diam kamu menyimpan" : receivedLine(got, nameOf), name: CARDS[got.card.type].name };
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
  if (how === "take-that") return `I'll Take That: kartu yang ditarik ${nameOf(fromId!)}`;
  return how === "favor" ? `${nameOf(fromId!)} memberimu` : `Kamu mengambil dari ${nameOf(fromId!)}`;
}

/**
 * Whether two views differ in nothing a move answers to. A leave vote only raises the version, so a move refused for
 * that alone can safely be sent again.
 */
export function onlyVoteChanged(before: Pick<ExplodingCatView, "public" | "hand" | "blind">, after: Pick<ExplodingCatView, "public" | "hand" | "blind">): boolean {
  const table = (view: typeof before) => JSON.stringify([view.public, view.hand, view.blind]);
  return table(before) === table(after);
}

/** A line split around the players it mentions: odd places are player ids, so no name is ever searched for in text. */
export function nameParts(build: (nameOf: (id: string) => string) => string): string[] {
  return build((id) => `\u0001${id}\u0001`).split("\u0001");
}

// The danger meter's counting is shared with the bot, so it lives in the rules.
export { bombsInPile, dangerPercent, drawRisk } from "../rules";

/** The notice for a card another player took; a hidden hand keeps the card's name to itself. */
export function lostNotice(lost: Loss, hidden: boolean, nameOf: (id: string) => string): { line: string; name: string; tail: string } {
  const other = nameOf(lost.byId);
  const name = hidden ? "satu kartu" : CARDS[lost.card.type].name;
  if (lost.how === "garbage") return { line: "Kamu menyetor", name, tail: "ke tumpukan" };
  return lost.how === "favor" ? { line: "Kamu memberi", name, tail: `ke ${other}` } : { line: `${other} mengambil`, name, tail: "darimu" };
}

export interface AttackNotice {
  victimId: string;
  /** Null when the attack has dropped off the public log. */
  attackerId: string | null;
  card: CardType | null;
  turns: number;
}

/** The attack behind the turns now owed, from public facts; null on an ordinary turn. It lasts until the last owed turn. */
export function attackNotice({ attacked, turnsOwed, players, currentPlayerIndex, log, pending, phase }: PublicState): AttackNotice | null {
  if (!attacked || phase === "game-over") return null;
  let cancelled = false;
  // An attack still in its Nope window has not landed: the turns owed are from the one before it.
  let unresolved = phase === "pending" && pending !== null;
  for (let index = log.length - 1; index >= 0; index -= 1) {
    const event = log[index]!;
    if (event.kind === "cancelled") cancelled = true;
    if (event.kind !== "play") continue;
    // A combo plays its cards for the steal, not for what they say: a pair of Attacks attacks nobody.
    const type = (event.cards?.length ?? 1) > 1 ? null : event.as ?? event.cards?.[0];
    if (!cancelled && !unresolved && (type === "attack" || type === "targeted-attack" || type === "personal-attack" || type === "attack-dead")) return { victimId: players[currentPlayerIndex]!.id, attackerId: event.playerId, card: type, turns: turnsOwed };
    cancelled = unresolved = false;
  }
  return { victimId: players[currentPlayerIndex]!.id, attackerId: null, card: null, turns: turnsOwed };
}

/** How hot the attack flame burns: 1-3, 4-5, and 6 or more draws still owed. */
export function fireLevel(turnsOwed: number): 0 | 1 | 2 | 3 {
  return turnsOwed >= 6 ? 3 : turnsOwed >= 4 ? 2 : turnsOwed >= 1 ? 1 : 0;
}

/** The gap under a finger at height `y` over a pile picture that spans `top` to `top + height`. */
export function gapAt(y: number, top: number, height: number, count: number): number {
  return Math.round(Math.max(0, Math.min(1, (y - top) / Math.max(1, height))) * count);
}

/** Who got what once both Armageddon charms are face up. */
export function duelLine(duel: NonNullable<PublicState["lastDuel"]>, nameOf: (id: string) => string): string {
  return `${duel.swapped ? "Ditukar" : "Tidak ditukar"}. ${nameOf(duel.goldHolderId)} mendapat Godcat, ${nameOf(duel.burntHolderId)} mendapat Devilcat.`;
}

/** Who a play is aimed at. A plain Attack names nobody: it goes to the next player still in. */
function aimedAt({ pending, players, currentPlayerIndex, direction }: Pick<PublicState, "pending" | "players" | "currentPlayerIndex" | "direction">) {
  return pending!.type === "attack" || pending!.type === "attack-dead" ? players[seatAfter(players, currentPlayerIndex, direction ?? 1)]?.id : pending!.targetId;
}

/** How long an automatic "Tidak" leaves the question up, so it can still be answered by hand. */
export const AUTO_PASS_MS = 1000;

/**
 * Whether a Nope window is about this player: they are its target, somebody Noped their own play, they have Noped it,
 * it leaves them to draw a known Cat, or it takes a card from them. The "only ask me about these" setting answers "Tidak" to every other window.
 */
export function nopeConcernsMe(table: Pick<PublicState, "pending" | "players" | "currentPlayerIndex" | "direction" | "turnsOwed" | "log">, meId: string): boolean {
  const { pending, players, currentPlayerIndex, direction, turnsOwed, log } = table;
  if (!pending) return false;
  if (pending.actorId === meId || aimedAt(table) === meId) return true;
  // Their Nope is already in this play (its id is the log line that opened it): they are fighting over it.
  if (log.some((event) => event.seq > pending.id && event.kind === "nope" && event.playerId === meId)) return true;
  // "Catomic Bomb" puts every Cat on top, and with one turn owed the next player is the one to draw it.
  if (pending.type === "catomic" && turnsOwed <= 1 && players[seatAfter(players, currentPlayerIndex, direction ?? 1)]?.id === meId) return true;
  const alive = players.find((player) => player.id === meId)?.alive;
  return pending.type === "grave-robber" ? !alive : !!alive && (pending.type === "garbage" || pending.type === "potluck" || pending.type === "feed-dead");
}

/** A play aimed at this player, from public facts. It gets a pop-up; plays aimed at others only reach the status line. */
/** `stash`: this player wears the crown, so a steal takes from the Stash. */
export interface Hit { playId: number; actorId: string; type: CardType | null; combo: "pair" | "triple" | "five" | null; named: CardType | null; stash?: boolean }

export function incomingHit({ pending, phase, players, currentPlayerIndex, direction, stash }: PublicState, meId: string): Hit | null {
  // "Feed the Dead" is aimed at a dead player, to their gain.
  if (phase !== "pending" || !pending || pending.actorId === meId || pending.nopes % 2 === 1 || pending.type === "feed-dead") return null;
  return aimedAt({ pending, players, currentPlayerIndex, direction }) === meId ? { playId: pending.id, actorId: pending.actorId, type: pending.type, combo: pending.combo, named: pending.named, ...(stash?.ownerId === meId && stash.count > 0 && { stash: true }) } : null;
}

/** "pending": it can still be Noped. "off": cancelled or came to nothing. "landed": it took effect. */
export function hitStage(hit: Hit, { pending, phase, log }: Pick<PublicState, "pending" | "phase" | "log">): "pending" | "off" | "landed" {
  if (phase === "pending" && pending?.id === hit.playId) return pending.nopes % 2 === 1 ? "off" : "pending";
  // The log is capped: once the play has left it, nothing says how it ended.
  if (!log.some((event) => event.seq === hit.playId)) return "off";
  for (const event of log) {
    if (event.seq <= hit.playId) continue;
    if (event.kind === "play") break;
    if (event.kind === "cancelled" || event.kind === "no-card") return "off";
  }
  return "landed";
}

/** What the hit means, or null when something else on screen already says so (a Favor, a card taken). */
export function hitLine({ type, combo, named, stash }: Hit, stage: "pending" | "landed", actor: string, turns: number, nopeInDeck = true): string | null {
  if (type === "attack" || type === "targeted-attack" || type === "attack-dead") return stage === "pending" && nopeInDeck ? `${actor} menyerangmu. Kalau tidak dibatalkan, kamu harus jalan ${turns} giliran.` : `${actor} menyerangmu. Kamu harus jalan ${turns} giliran.`;
  if (type === "mark") return stage === "pending" ? `${actor} mau menandai satu kartumu, sehingga semua pemain bisa melihatnya.` : "Satu kartumu sekarang terlihat oleh semua pemain.";
  if (type === "take-that") return stage === "pending" ? `${actor} mau memasang I'll Take That di depanmu.` : `Kartu yang kamu tarik berikutnya menjadi milik ${actor}.`;
  if (type === "curse") return stage === "pending" ? `${actor} mau mengutukmu. Kartumu akan tertutup, juga untukmu, sampai kamu berhasil menarik kartu.` : "Kartumu sekarang tertutup sampai kamu berhasil menarik kartu.";
  if (stage === "landed") return null;
  if (stash && (type === "favor" || combo === "pair" || combo === "triple")) return `${actor} mau mencuri darimu. Yang diambil kartu acak dari Stash; tanganmu aman.`;
  if (type === "favor") return `${actor} meminta satu kartu darimu. Kamu yang memilih kartunya.`;
  if (combo === "pair") return `${actor} mau mengambil satu kartumu tanpa melihatnya.`;
  if (combo === "triple" && named) return `${actor} meminta ${CARDS[named].name} darimu.`;
  return `${actor} mengarahkan kartu ini kepadamu.`;
}

/** The draw pile was mixed up: the animation and the sound go with these lines of the log. */
const SHUFFLES: ReadonlyArray<LogKind> = ["shuffle", "garbage", "grave-robber", "catomic", "cats-back"];
/** How long the pile is seen shuffling; the recording is about this long. */
export const SHUFFLE_MS = 1600;

/** The TV's sound button. While the browser still holds audio, the press that releases it never mutes. */
export const mutedAfterPress = (muted: boolean, ready: boolean) => (ready ? !muted : false);

/** What put a player out. A Barking Kitten or burnt charm loss carries no bomb card, so it stays "Gugur". */
export const outLabel = ({ bomb }: { bomb?: { type: CardType } | null }) => (bomb ? (bomb.type === "imploding" ? "Imploded" : "Exploded") : "Gugur");

/** The risk gauge in three stages. Each has its own word, so the colour is never the only sign. */
export function riskStage(percent: number) {
  if (percent >= 50) return { key: "high", name: "Gawat" };
  if (percent >= 25) return { key: "mid", name: "Deg-degan" };
  return { key: "low", name: "Santai" };
}
export const shuffledSince = (log: ReadonlyArray<LogEvent>, seq: number) => log.findLast((event) => event.seq > seq && SHUFFLES.includes(event.kind))?.seq ?? null;

const EDITION_NAMES: Record<PublicState["profile"], string> = { original: "Original", "party-pack": "Party Pack", "good-vs-evil": "Good vs Evil", recipes: "Recipes for Disaster" };

/** The edition and its packs as one line, e.g. "Party Pack: Imploding + Streaking". A recipe names itself. */
export function editionLine(table: Pick<PublicState, "profile" | "recipe" | "custom" | "imploding" | "streaking" | "barking" | "zombie">): string {
  const packs = [table.imploding && "Imploding", table.streaking && "Streaking", table.barking && "Barking", table.zombie && "Zombie"].filter((name): name is string => !!name);
  const contents = table.recipe ? recipeFor(table.recipe, table.custom)!.name : packs.join(" + ");
  return EDITION_NAMES[table.profile] + (contents ? `: ${contents}` : "");
}

/** What the table is doing, for anyone not being asked: the status line of a waiting phone and of the TV. */
export function tableStatus(table: PublicState, waitingOnId: string | null, name: (id: string) => string): string {
  if (table.phase === "game-over") return table.winnerId ? `${name(table.winnerId)} menang!` : "Permainan dihentikan";
  if (table.phase === "pending") return table.pending!.nopes % 2 === 1 ? "Aksi sedang dibatalkan" : inDeck(table, "nope") ? "Jendela Nope" : "Aksi berjalan";
  if (table.phase === "garbage") return `Menunggu ${table.garbage!.waiting.length} setoran`;
  const actor = name(waitingOnId!);
  const bomb = table.danger?.source === "bomb" ? table.danger.bomb.type : null;
  if (table.phase === "reinsert" && bomb && (bomb === "imploding" || table.zombie)) return `${actor} sedang menyelipkan ${CARDS[bomb].name}`;
  if (table.phase === "revive") return `${actor} sedang memilih pemain yang dihidupkan`;
  if (table.phase === "defuse" || table.phase === "reinsert") return `${actor} sedang menjinakkan ${CARDS[table.danger?.source === "barking" ? "barking" : "bomb"].name}`;
  return table.phase === "turn" ? `Giliran ${actor}` : `Menunggu ${actor}`;
}

/** The one sound for a batch of new public events; an elimination and the win have their own, played apart. */
export function eventSound(fresh: readonly LogKind[], shuffled: boolean) {
  if (fresh.includes("out") || fresh.includes("win")) return null;
  return fresh.some((kind) => ["bomb", "explode", "imploding", "imploded"].includes(kind)) ? "bomb" : shuffled ? "shuffle" : fresh.includes("nope") ? "nope" : fresh.includes("defuse") ? "safe"
    : fresh.includes("play") || fresh.includes("flip") ? "play" : fresh.includes("draw") ? "draw" : null;
}
