/**
 * Turns the public card log into the pictures a screen shows in turn: the old table while a card is in the air, the
 * card in its row once it lands, and for a BUST the drawn card next to its duplicate before the row closes. Every
 * picture has a server time, so all screens change together. Pure, so it can be tested.
 */

import type { Card, CardMove, Flip7PublicState, MotionEvent, PlayerPublicState } from "@/games/flip-7-vengeance/contract";
import { BUST_CLOSE_MS, BUST_HOLD_MS, FLIGHT_MS, STEP_GAP_MS, applyMove, eventMs, heldOf, isHeld, joinsRow, moveHeld, stepsOf, type HeldCard } from "@/games/flip-7-vengeance/motion";
import { scoreline } from "@/games/flip-7-vengeance/rules";

export interface BustView {
  playerId: string;
  card: Card;
  /** False while the card lies open next to its duplicate; true once the row has turned face down. */
  closed: boolean;
  /** The score the row keeps showing until it drops. */
  score: { total: number; round: number };
}

export interface Frame {
  /** Server time this picture starts. */
  at: number;
  pub: Flip7PublicState;
  /** Cards in the air: hidden where they leave, with a hidden slot where they land. */
  flying: CardMove[];
  landsAt: number;
  /** Cards that have just landed. */
  arrived: CardMove[];
  busts: BustView[];
  /** Action cards and unplaced Modifiers lying in front of a player in this picture. */
  held: HeldCard[];
  /** The screen is still catching up with the server, so nothing can be picked. */
  running: boolean;
}

export const still = (pub: Flip7PublicState): Frame => ({ at: 0, pub, flying: [], landsAt: 0, arrived: [], busts: [], held: heldOf(pub), running: false });

/** True while this picture shows cards moving, so "waiting for a pick" would be stale words. */
export const isDealing = (frame: Frame) => frame.flying.length + frame.arrived.length + frame.busts.length > 0 && frame.running;

/** Up to this far behind the shared start a screen catches up, so it stays in step with the others. */
const CATCH_UP_MS = 250;
/** An event over for longer than this (a poll interval and some) is not replayed: the screen just shows the table. */
const STALE_MS = 2000;

/**
 * The logged events this screen has not played (`seen` is the last `seq` it did), and from when. A screen that
 * heard well after the start (only the poll is getting through) plays them in full from now, not cut short.
 * `gap` means some unplayed event cannot be replayed (long over, or already out of the log), so the rest would be
 * staged on the wrong table: show the newest table as it is.
 */
export function pickUp(events: readonly MotionEvent[], seen: number, now: number): { fresh: MotionEvent[]; from: number; gap: boolean } {
  const fresh = events.filter((event) => event.seq > seen && (event.startAt ?? now) + eventMs(event.moves) > now - STALE_MS);
  const behind = now - (fresh[0]?.startAt ?? now);
  const gap = events.some((event) => event.seq > seen) && fresh[0]?.seq !== seen + 1;
  return { fresh, from: behind > CATCH_UP_MS ? now : 0, gap };
}

/** The picture to render: nothing can be picked while the server has card moves this screen has not taken in. */
export const present = (frame: Frame, takenSeq: number, latestSeq: number): Frame => (latestSeq > takenSeq ? { ...frame, running: true } : frame);

/**
 * Pictures for `events` on top of the table `base`, none earlier than `from`. `tail` is the table they end on and
 * `held` its held cards: the log moves rows only, so a batch that continues from `tail` must be given them.
 */
export function stage(base: Flip7PublicState, events: readonly MotionEvent[], from: number, baseHeld: HeldCard[] = heldOf(base)): { frames: Frame[]; end: number; tail: Flip7PublicState; held: HeldCard[] } {
  const frames: Frame[] = [];
  let pub = base;
  let end = from;
  let held = baseHeld;
  for (const event of events) {
    let at = Math.max(end, event.startAt ?? end);
    stepsOf(event.moves).forEach((step, index) => {
      if (index > 0) at += STEP_GAP_MS;
      frames.push({ ...still(pub), held, at, flying: step, landsAt: at + FLIGHT_MS, running: true });
      pub = step.reduce(applyMove, pub);
      held = step.reduce(moveHeld, held);
      at += FLIGHT_MS;
      const busts: BustView[] = step.filter((move) => move.bust).flatMap((move) => {
        const player = pub.players.find((candidate) => candidate.id === move.to);
        return player ? [{ playerId: move.to, card: move.card, closed: false, score: scoreline(player, pub.phase, pub.brutalMode) }] : [];
      });
      frames.push({ ...still(pub), held, at, arrived: step, busts, running: true });
      if (busts.length === 0) return;
      at += BUST_HOLD_MS;
      pub = { ...pub, players: pub.players.map((player) => (busts.some((bust) => bust.playerId === player.id) ? { ...player, status: "BUST" } : player)) };
      frames.push({ ...still(pub), held, at, busts: busts.map((bust) => ({ ...bust, closed: true })), running: true });
      at += BUST_CLOSE_MS;
    });
    end = at;
  }
  return { frames, end, tail: pub, held };
}

/** What one row draws in this picture: its cards, the ones on their way, the bust card, and each card's mark. */
export function rowView(frame: Pick<Frame, "flying" | "arrived" | "busts" | "held">, player: PlayerPublicState) {
  const bust = frame.busts.find((candidate) => candidate.playerId === player.id) ?? null;
  const leaving = new Set(frame.flying.filter((move) => move.from === player.id).map((move) => move.card.id));
  const arriving = frame.flying.filter((move) => move.to === player.id && (move.bust || joinsRow(move) || isHeld(move))).map((move) => move.card);
  const landed = new Set(frame.arrived.map((move) => move.card.id));
  const joining = arriving.filter((card) => !frame.flying.some((move) => move.card === card && !move.bust && isHeld(move)));
  const extra = bust ? [...joining, bust.card] : joining;
  const mark = (card: Card): string => {
    if (arriving.includes(card)) return "is-incoming";
    if (leaving.has(card.id)) return "is-leaving";
    const open = bust !== null && !bust.closed;
    const match = open && card.kind === "NUMBER" && bust.card.kind === "NUMBER" && card.value === bust.card.value;
    const flip = landed.has(card.id) || (open && card.id === bust.card.id);
    return [match ? "is-match" : "", flip ? "is-open" : ""].filter(Boolean).join(" ");
  };
  // A card played onto its own holder (Flip Four on yourself) is both held and arriving: list it once.
  const incoming = arriving.filter((card) => frame.flying.some((move) => move.card === card && isHeld(move)));
  const held = [
    ...frame.held.filter((item) => item.playerId === player.id && !incoming.some((card) => card.id === item.card.id)).map((item) => item.card),
    ...incoming,
  ];
  return {
    bust,
    held,
    numbers: [...player.numberCards, ...extra.filter((card) => card.kind === "NUMBER")],
    modifiers: [...player.modifiers, ...extra.filter((card) => card.kind === "MODIFIER")],
    mark,
  };
}

export interface ClockSample { offset: number; rtt: number; takenAt: number }

/**
 * How far this device's clock is from the server's, from a response's `serverNow`: the quickest round trip is the
 * most exact one; a jump of the clock or an old sample replaces it.
 */
export function betterSample(current: ClockSample | null, serverNow: number, sentAt: number, receivedAt: number): ClockSample {
  const sample = { offset: serverNow - (sentAt + receivedAt) / 2, rtt: receivedAt - sentAt, takenAt: receivedAt };
  if (!current || sample.rtt <= current.rtt + 20 || receivedAt - current.takenAt > 60_000 || Math.abs(sample.offset - current.offset) > 1000 + sample.rtt) return sample;
  return current;
}
