import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";
import type { Card, Flip7PublicState, NumberCard } from "@/games/flip-7-vengeance/contract";
import { resetCardIds } from "@/games/flip-7-vengeance/deck";
import { createGame, hit, pickTargetCard, pickTargetPlayer, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { BUST_CLOSE_MS, BUST_HOLD_MS, FLIGHT_MS, LEAD_MS, eventMs } from "@/games/flip-7-vengeance/motion";
import { PlayerRow } from "@/games/flip-7-vengeance/ui/player-row";
import { betterSample, pickUp, present, rowView, stage, still } from "@/games/flip-7-vengeance/ui/staging";

beforeEach(() => resetCardIds());

const two = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }];
const num = (id: string, value: number): NumberCard => ({ kind: "NUMBER", id, value, special: null });
const withDrawPile = (state: Flip7EngineState, cards: Card[]): Flip7EngineState => ({ ...state, drawPile: cards, public: { ...state.public, drawPileCount: cards.length } });
/** The adapter's part: give each new event its start time. */
const stamped = (pub: Flip7PublicState, startAt: number) => (pub.events ?? []).map((event) => ({ ...event, startAt: event.startAt ?? startAt }));
const row = (pub: Flip7PublicState, index: number) => pub.players[index]!;

/** p1 holds a 5 and draws another one. */
function bust() {
  let state = withDrawPile(createGame(two), [num("a", 5), num("b", 3), num("c", 5)]);
  state = hit(hit(state, "p1"), "p2");
  const before = state.public;
  state = hit(state, "p1");
  const events = stamped(state.public, 10_000).slice(-1);
  return { before, after: state.public, events };
}

describe("a held Action card", () => {
  it("lies in the drawer's row while its target is picked, then leaves for the discard pile", () => {
    const three = [...two, { id: "p3", name: "Cici" }];
    let state = withDrawPile(createGame(three), [num("x", 2), num("y", 9), num("z", 4), { kind: "ACTION", id: "act", action: "DISCARD" }]);
    state = hit(hit(hit(state, "p1"), "p2"), "p3");
    const beforeDraw = state.public;
    state = hit(state, "p1");
    const drawn = stage(beforeDraw, stamped(state.public, 10_000).slice(-1), 0);
    const landed = drawn.frames.at(-1)!;
    expect(rowView(landed, row(landed.pub, 0)).held.map((card) => card.id)).toEqual(["act"]);
    expect(rowView(still(state.public), row(state.public, 0)).held.map((card) => card.id)).toEqual(["act"]);

    const pending = state.public;
    state = pickTargetCard(pickTargetPlayer(state, "p1", "p2"), "p1", "p2", "y");
    const used = stage(pending, stamped(state.public, 20_000).slice(-1), 0);
    const flying = used.frames[0]!;
    expect(rowView(flying, row(flying.pub, 0)).mark(flying.held[0]!.card)).toBe("is-leaving");
    const after = used.frames.at(-1)!;
    expect(rowView(after, row(after.pub, 0)).held).toEqual([]);
    expect(after.pub.topDiscard).not.toBeNull();
    expect(after.pub.discardPileCount).toBe(pending.discardPileCount + 2);
  });

  it("lists a card played on its own holder once, and keeps held cards when a batch continues from another", () => {
    let state = withDrawPile(createGame(two), [{ kind: "ACTION", id: "act", action: "FLIP_FOUR" }, num("a", 1), num("b", 2), num("c", 1)]);
    const start = state.public;
    state = hit(state, "p1");
    const first = stage(start, stamped(state.public, 10_000).slice(-1), 0);
    const pending = state.public;
    state = pickTargetPlayer(state, "p1", "p1");
    const second = stage(first.tail, stamped(state.public, 20_000).slice(-1), 0, first.held);
    for (const frame of second.frames) {
      const ids = rowView(frame, row(frame.pub, 0)).held.map((card) => card.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(rowView(second.frames[0]!, row(pending, 0)).held.map((card) => card.id)).toEqual(["act"]);
    expect(second.held).toEqual([]);
  });
});

describe("stage", () => {
  it("shows a bust card open beside its duplicate, then closes the row, and only then drops the score", () => {
    const { before, after, events } = bust();
    const { frames, end } = stage(before, events, 0);
    expect(frames.map((frame) => frame.at - 10_000)).toEqual([0, FLIGHT_MS, FLIGHT_MS + BUST_HOLD_MS]);
    expect(end - 10_000).toBe(FLIGHT_MS + BUST_HOLD_MS + BUST_CLOSE_MS);
    expect(end - 10_000).toBe(eventMs(events[0]!.moves));

    const [flying, open, closed] = frames as [(typeof frames)[0], (typeof frames)[0], (typeof frames)[0]];
    expect(flying.flying.map((move) => move.card.id)).toEqual(["c"]);
    expect(rowView(flying, row(flying.pub, 0)).mark(flying.flying[0]!.card)).toBe("is-incoming");

    const openRow = rowView(open, row(open.pub, 0));
    expect(row(open.pub, 0).status).toBe("ACTIVE");
    expect(openRow.numbers.map((card) => card.id)).toEqual(["a", "c"]);
    expect(openRow.mark(openRow.numbers[0]!)).toBe("is-match");
    expect(openRow.mark(openRow.numbers[1]!)).toBe("is-match is-open");

    expect(row(closed.pub, 0).status).toBe("BUST");
    expect(closed.busts[0]).toMatchObject({ closed: true, score: { total: 5, round: 5 } }); // the lone 5, still shown
    expect(row(after, 0).status).toBe("BUST"); // the settled table: score 0 again
    expect(frames.every((frame) => frame.running)).toBe(true);
  });

  it("renders the open card and its duplicate face up, and the closed row face down with the score held", () => {
    const { before, events } = bust();
    const { frames } = stage(before, events, 0);
    const html = (index: number) => renderToStaticMarkup(<PlayerRow pub={frames[index]!.pub} player={row(frames[index]!.pub, 0)} mine turn={false} picking={false} choices={[]} onSelect={() => {}} motion={frames[index]} />);
    expect(html(1)).toContain("Angka 5 kembar!");
    expect(html(1).match(/data-card="[ac]"/g)).toHaveLength(2);
    expect(html(1)).not.toContain(">BUST<");
    expect(html(2).match(/f7c-back/g)).toHaveLength(2);
    expect(html(2)).toContain(">BUST</span>");
    expect(html(2)).toContain('aria-label="Skor 5"');
  });

  it("deals Flip Four one card at a time, and a following event waits its turn", () => {
    let state = withDrawPile(createGame(two), [{ kind: "ACTION", id: "ff", action: "FLIP_FOUR" }, num("a", 1), num("b", 2), num("c", 3), num("d", 4), num("e", 6)]);
    state = hit(state, "p1");
    const before = state.public;
    state = pickTargetPlayer(state, "p1", "p2");
    state = hit(state, "p2");
    const events = [{ ...stamped(state.public, 0).at(-2)!, startAt: 1_000 }, { ...stamped(state.public, 0).at(-1)!, startAt: 1_100 }];
    const { frames, end } = stage(before, events, 0);
    const flights = frames.filter((frame) => frame.flying.length > 0);
    expect(flights.map((frame) => frame.flying[0]!.card.id)).toEqual(["ff", "a", "b", "c", "d", "e"]);
    expect(flights.map((frame) => row(frame.pub, 1).numberCards.length)).toEqual([0, 0, 1, 2, 3, 4]);
    expect(end).toBe(1_000 + eventMs(events[0]!.moves) + eventMs(events[1]!.moves));
  });

  it("applies an event with no card moves at its start time", () => {
    const { before } = bust();
    expect(stage(before, [{ seq: 9, startAt: 500 + LEAD_MS, moves: [] }], 0)).toEqual({ frames: [], end: 500 + LEAD_MS, tail: before, held: [] });
  });
});

describe("pickUp", () => {
  const card: Card = num("z", 1);
  const events = [{ seq: 3, startAt: 10_000, moves: [{ card, from: "deck", to: "p1" }] }, { seq: 4, startAt: 12_000, moves: [{ card, from: "p1", to: "discard" }] }];

  it("keeps the shared start when the screen is on time or a little behind", () => {
    expect(pickUp(events, 3, 11_900)).toEqual({ fresh: [events[1]], from: 0, gap: false });
    expect(pickUp(events, 3, 12_200)).toEqual({ fresh: [events[1]], from: 0, gap: false });
  });

  it("plays in full from now when it heard late, and not at all once long over", () => {
    expect(pickUp(events, 3, 13_500)).toEqual({ fresh: [events[1]], from: 13_500, gap: false });
    expect(pickUp(events, 2, 30_000).fresh).toEqual([]);
    expect(pickUp(events, 4, 12_000).fresh).toEqual([]);
  });
});

describe("pickUp gaps", () => {
  const card: Card = num("z", 1);
  const events = [3, 4].map((seq) => ({ seq, startAt: seq === 3 ? 1_000 : 12_000, moves: [{ card, from: "deck", to: "p1" }] }));

  it("flags a gap when an unplayed event is long over or has left the log", () => {
    expect(pickUp(events, 2, 12_000).gap).toBe(true); // 3 is stale, 4 alone would be staged on the table before 3
    expect(pickUp(events, 1, 1_000).gap).toBe(true); // 2 is no longer logged
    expect(pickUp(events, 2, 30_000).gap).toBe(true);
    expect(pickUp(events, 2, 1_000).gap).toBe(false);
    expect(pickUp(events, 4, 30_000).gap).toBe(false);
  });
});

describe("present", () => {
  it("blocks picks from the first render with moves the screen has not taken in", () => {
    const frame = still(createGame(two).public);
    expect(present(frame, 3, 4).running).toBe(true);
    expect(present(frame, 4, 4)).toBe(frame);
  });
});

describe("betterSample", () => {
  it("keeps the quickest round trip, and takes a new one when the clock has jumped", () => {
    const first = betterSample(null, 5_100, 0, 200);
    expect(first).toEqual({ offset: 5_000, rtt: 200, takenAt: 200 });
    const quick = betterSample(first, 6_010, 1_000, 1_020);
    expect(quick.offset).toBe(5_000);
    expect(betterSample(quick, 7_200, 2_000, 2_400)).toBe(quick);
    expect(betterSample(quick, 40_200, 3_000, 3_400).offset).toBe(37_000);
  });
});
