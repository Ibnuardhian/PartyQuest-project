import { beforeEach, describe, expect, it } from "vitest";
import type { Card, CardMove, Flip7PublicState, NumberCard } from "@/games/flip-7-vengeance/contract";
import { resetCardIds } from "@/games/flip-7-vengeance/deck";
import {
  chooseFlip7Bonus,
  createGame,
  Flip7RuleError,
  hit,
  pickTargetCard,
  pickTargetPlayer,
  startNextRound,
  stay,
  type Flip7EngineState,
} from "@/games/flip-7-vengeance/engine/engine";
import {
  AUTO_HIT_MS,
  BUST_CLOSE_MS,
  BUST_HOLD_MS,
  FLIGHT_MS,
  LEAD_MS,
  STEP_GAP_MS,
  applyMove,
  autoHitAt,
  eventMs,
  motionEndsAt,
  heldOf,
  moveHeld,
} from "@/games/flip-7-vengeance/motion";
import { pcg32 } from "@/games/flip-7-vengeance/pcg";

beforeEach(() => resetCardIds());

const two = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }];
const num = (id: string, value: number, special: NumberCard["special"] = null): NumberCard => ({ kind: "NUMBER", id, value, special });
const action = (kind: "JUST_ONE_MORE" | "FLIP_FOUR" | "SWAP" | "STEAL" | "DISCARD"): Card => ({ kind: "ACTION", id: `act-${kind}`, action: kind });
const minus4: Card = { kind: "MODIFIER", id: "mod-4", effect: "-4" };

const withDrawPile = (state: Flip7EngineState, cards: Card[]): Flip7EngineState => ({ ...state, drawPile: cards, public: { ...state.public, drawPileCount: cards.length } });
const withRows = (state: Flip7EngineState, rows: NumberCard[][]): Flip7EngineState => ({ ...state, public: { ...state.public, players: state.public.players.map((player, index) => ({ ...player, numberCards: rows[index] ?? [] })) } });
const lastMoves = (state: Flip7EngineState) => state.public.events!.at(-1)!.moves;
const short = (moves: CardMove[]) => moves.map((move) => `${move.card.id}:${move.from}>${move.to}${move.bust ? " bust" : ""}${move.together ? " together" : ""}`);

describe("a moved modifier", () => {
  it("lands in the receiver's row when the log is replayed", () => {
    const rows = [[num("x", 2)], []];
    const start = withRows(createGame(two), rows);
    const table = { ...start, public: { ...start.public, players: start.public.players.map((player) => (player.id === "p2" ? { ...player, modifiers: [minus4] } : player)) } };
    let state = hit(withDrawPile(table, [action("STEAL")]), "p1");
    const before = state.public;
    state = pickTargetCard(state, "p1", "p2", "mod-4");
    expect(short(lastMoves(state))).toEqual(["mod-4:p2>p1", "act-STEAL:p1>discard together"]);
    const replayed = lastMoves(state).reduce(applyMove, before);
    expect(replayed.players.map((player) => player.modifiers.map((card) => card.id))).toEqual([["mod-4"], []]);
  });

  it("changes places with a number in one Swap step", () => {
    const start = withRows(createGame(two), [[num("x", 2)], []]);
    const table = { ...start, public: { ...start.public, players: start.public.players.map((player) => (player.id === "p2" ? { ...player, modifiers: [minus4] } : player)) } };
    let state = hit(withDrawPile(table, [action("SWAP")]), "p1");
    state = pickTargetPlayer(state, "p1", "p1");
    state = pickTargetCard(state, "p1", "p1", "x");
    state = pickTargetPlayer(state, "p1", "p2");
    const before = state.public;
    state = pickTargetCard(state, "p1", "p2", "mod-4");
    expect(short(lastMoves(state))).toEqual(["mod-4:p2>p1", "x:p1>p2 together", "act-SWAP:p1>discard together"]);
    const replayed = lastMoves(state).reduce(applyMove, before);
    expect(replayed.players.map((player) => [player.numberCards.map((card) => card.id), player.modifiers.map((card) => card.id)])).toEqual([[[], ["mod-4"]], [["x"], []]]);
  });
});

describe("public card log", () => {
  it("records a number draw, and flags the one that busts", () => {
    let state = withDrawPile(createGame(two), [num("a", 5), num("b", 3), num("c", 5)]);
    state = hit(state, "p1");
    expect(short(lastMoves(state))).toEqual(["a:deck>p1"]);
    expect(state.public.events!.at(-1)!.startAt).toBeNull();
    state = hit(state, "p2");
    state = hit(state, "p1");
    expect(short(lastMoves(state))).toEqual(["c:deck>p1 bust"]);
  });

  it("records a draw that turns into a Modifier, then where the Modifier goes", () => {
    let state = withDrawPile(createGame(two), [minus4]);
    state = hit(state, "p1"); // lastAction says nothing about this draw
    expect(state.public.lastAction).toBeNull();
    expect(short(lastMoves(state))).toEqual(["mod-4:deck>p1"]);
    state = pickTargetPlayer(state, "p1", "p2");
    expect(short(lastMoves(state))).toEqual(["mod-4:p1>p2"]);
    expect(state.public.events).toHaveLength(2);
  });

  it("records every Flip Four draw and the cards its bust cancels", () => {
    let state = withDrawPile(createGame(two), [action("FLIP_FOUR"), num("a", 1), minus4, num("b", 2), num("c", 1)]);
    state = hit(state, "p1");
    state = pickTargetPlayer(state, "p1", "p2");
    expect(short(lastMoves(state))).toEqual([
      "act-FLIP_FOUR:p1>p2",
      "a:deck>p2",
      "mod-4:deck>p2",
      "b:deck>p2",
      "c:deck>p2 bust",
      "act-FLIP_FOUR:p2>discard together",
      "mod-4:p2>discard",
    ]);
  });

  it("records Steal, Swap, Discard, and an Unlucky 7 clear with their direction", () => {
    const rows = [[num("x", 2)], [num("y", 9)]];
    let steal = withDrawPile(withRows(createGame(two), rows), [action("STEAL")]);
    steal = pickTargetCard(hit(steal, "p1"), "p1", "p2", "y");
    expect(short(lastMoves(steal))).toEqual(["y:p2>p1", "act-STEAL:p1>discard together"]);

    let swap = withDrawPile(withRows(createGame(two), rows), [action("SWAP")]);
    swap = hit(swap, "p1");
    swap = pickTargetPlayer(swap, "p1", "p1");
    swap = pickTargetCard(swap, "p1", "p1", "x");
    swap = pickTargetPlayer(swap, "p1", "p2");
    swap = pickTargetCard(swap, "p1", "p2", "y");
    expect(short(lastMoves(swap))).toEqual(["y:p2>p1", "x:p1>p2 together", "act-SWAP:p1>discard together"]);

    let discard = withDrawPile(withRows(createGame(two), rows), [action("DISCARD")]);
    discard = hit(discard, "p1");
    discard = pickTargetPlayer(discard, "p1", "p2");
    discard = pickTargetCard(discard, "p1", "p2", "y");
    expect(short(lastMoves(discard))).toEqual(["y:p2>discard", "act-DISCARD:p1>discard together"]);

    let unlucky = withDrawPile(withRows(createGame(two), [[num("x", 2), num("z", 4)]]), [num("u", 7, "UNLUCKY_7")]);
    unlucky = hit(unlucky, "p1");
    expect(short(lastMoves(unlucky))).toEqual(["u:deck>p1", "x:p1>discard", "z:p1>discard together"]);
  });

  it("keeps only the last few operations, with a rising sequence", () => {
    let state = createGame(two);
    state = withDrawPile(state, [num("a", 1), num("b", 2), num("c", 3), num("d", 4), num("e", 5), num("f", 6)]);
    for (let turn = 0; turn < 6; turn += 1) state = hit(state, turn % 2 === 0 ? "p1" : "p2");
    expect(state.public.events!.map((event) => event.seq)).toEqual([3, 4, 5, 6]);
  });

  it("still works on a session stored before the log existed", () => {
    const fresh = withDrawPile(createGame(two), [num("a", 1)]);
    const old: Flip7EngineState = { ...fresh, public: { ...fresh.public, events: undefined } };
    expect(autoHitAt(old.public)).toBe(AUTO_HIT_MS);
    expect(short(lastMoves(hit(old, "p1")))).toEqual(["a:deck>p1"]);
  });

  it("sends a used Action card to the discard pile after the target's draw", () => {
    let state = withDrawPile(createGame(two), [action("JUST_ONE_MORE"), num("a", 1)]);
    state = pickTargetPlayer(hit(state, "p1"), "p1", "p2");
    expect(short(lastMoves(state))).toEqual(["act-JUST_ONE_MORE:p1>p2", "a:deck>p2", "act-JUST_ONE_MORE:p2>discard together"]);
  });

  it("replays to the engine's own rows through many random games", () => {
    const rows = (pub: Flip7PublicState) => pub.players.map((player) => ({ id: player.id, numbers: player.numberCards.map((card) => card.id).sort(), modifiers: player.modifiers.map((card) => card.id).sort() }));
    const four = ["a", "b", "c", "d"].map((id) => ({ id, name: id }));
    for (let seed = 1; seed <= 40; seed += 1) {
      const next = pcg32(BigInt(seed), 11n);
      const random = () => next() / 0x1_0000_0000;
      let state = createGame(four, { targetScore: 200, brutalMode: seed % 2 === 0 }, random);
      for (let turn = 0; turn < 300 && state.public.phase !== "GAME_OVER"; turn += 1) {
        const before = state.public;
        state = randomStep(state, random);
        if (state.public.lastAction?.kind === "NEW_ROUND" && before.phase === "ROUND_OVER") continue; // the table is simply cleared
        const replayed = state.public.events!.at(-1)!.moves.reduce(applyMove, before);
        const held = (list: ReturnType<typeof heldOf>) => list.map((item) => `${item.playerId}:${item.card.id}`).sort();
        expect(held(state.public.events!.at(-1)!.moves.reduce(moveHeld, heldOf(before))), `held, seed ${seed}, turn ${turn}, ${JSON.stringify(state.public.events!.at(-1))}`).toEqual(held(heldOf(state.public)));
        expect(rows(replayed), `seed ${seed}, turn ${turn}, ${JSON.stringify(state.public.events!.at(-1))}`).toEqual(rows(state.public));
      }
    }
  }, 30_000);
});

/** Any move the engine accepts, tried from a random start. */
function randomStep(state: Flip7EngineState, random: () => number): Flip7EngineState {
  const { phase, players, currentPlayerIndex, pendingAction, pendingBrutalFlip7 } = state.public;
  const options: Array<() => Flip7EngineState> = [];
  if (phase === "ROUND_OVER") options.push(() => startNextRound(state));
  else if (phase === "DRAWING") {
    const id = players[currentPlayerIndex]!.id;
    options.push(() => hit(state, id), () => hit(state, id), () => stay(state, id));
  } else if (phase === "PENDING_BRUTAL_FLIP7_CHOICE") options.push(() => chooseFlip7Bonus(state, pendingBrutalFlip7!.playerId, "self"));
  else if (phase === "PENDING_TARGET_PLAYER") options.push(...players.map((target) => () => pickTargetPlayer(state, pendingAction!.actorId, target.id)));
  else options.push(...players.flatMap((target) => [...target.numberCards, ...target.modifiers].map((card) => () => pickTargetCard(state, pendingAction!.actorId, target.id, card.id))));
  const start = Math.floor(random() * options.length);
  for (let offset = 0; offset < options.length; offset += 1) {
    try {
      return options[(start + offset) % options.length]!();
    } catch (error) {
      if (!(error instanceof Flip7RuleError)) throw error;
    }
  }
  throw new Error(`stuck in ${phase}`);
}

describe("STAY with no number card", () => {
  it("is refused until a number card is in the row, and again after that card is taken", () => {
    let state = withDrawPile(createGame(two), [num("a", 5), action("STEAL")]);
    expect(() => stay(state, "p1")).toThrow("Belum ada kartu angka");
    state = hit(state, "p1");
    state = hit(state, "p2"); // Steal: p2 takes p1's only card
    state = pickTargetCard(state, "p2", "p1", "a");
    expect(state.public.players[0]!.numberCards).toEqual([]);
    expect(() => stay(state, "p1")).toThrow("Belum ada kartu angka");
    expect(autoHitAt(state.public)).not.toBeNull();
  });
});

describe("timing", () => {
  const draw = (id: string): CardMove => ({ card: num(id, 1), from: "deck", to: "p1" });

  it("lasts one flight per step, plus the reveal for a bust", () => {
    expect(eventMs([])).toBe(0);
    expect(eventMs([draw("a")])).toBe(FLIGHT_MS);
    expect(eventMs([draw("a"), draw("b")])).toBe(2 * FLIGHT_MS + STEP_GAP_MS);
    expect(eventMs([draw("a"), { ...draw("b"), together: true }])).toBe(FLIGHT_MS);
    expect(eventMs([{ ...draw("a"), bust: true }])).toBe(FLIGHT_MS + BUST_HOLD_MS + BUST_CLOSE_MS);
  });

  it("plays events one after another", () => {
    const events = [{ seq: 1, startAt: 1_000, moves: [{ ...draw("a"), bust: true as const }] }, { seq: 2, startAt: 1_100, moves: [draw("b")] }];
    expect(motionEndsAt(events)).toBe(1_000 + FLIGHT_MS + BUST_HOLD_MS + BUST_CLOSE_MS + FLIGHT_MS);
    expect(motionEndsAt()).toBe(0);
  });

  it("is due AUTO_HIT_MS into a turn with no number card, and only then", () => {
    const pub = createGame(two).public;
    expect(autoHitAt({ ...pub, actorSince: 10_000 })).toBe(10_000 + AUTO_HIT_MS);
    // The only player left keeps the same actorSince, so the last operation counts too.
    const events = [{ seq: 1, startAt: 20_000 + LEAD_MS, moves: [draw("a")] }];
    expect(autoHitAt({ ...pub, actorSince: 10_000, events })).toBe(20_000 + AUTO_HIT_MS);
    expect(autoHitAt(withRows(createGame(two), [[num("a", 1)]]).public)).toBeNull();
    expect(autoHitAt({ ...pub, phase: "ROUND_OVER" })).toBeNull();
    expect(autoHitAt({ ...pub, phase: "PENDING_TARGET_PLAYER" })).toBeNull();
  });

  it("HITs for a Zero holder, whatever else is in the row, after the bust reveal too", () => {
    const zero = num("z", 0, "ZERO");
    for (const row of [[zero], [num("a", 5), zero]]) {
      const pub = withRows(createGame(two), [row]).public;
      expect(autoHitAt({ ...pub, actorSince: 10_000 })).toBe(10_000 + AUTO_HIT_MS);
      expect(autoHitAt({ ...pub, phase: "PENDING_TARGET_PLAYER" })).toBeNull();
      expect(autoHitAt({ ...pub, phase: "PENDING_TARGET_CARD" })).toBeNull();
      const events = [{ seq: 1, startAt: 10_000 + LEAD_MS, moves: [{ ...draw("b"), bust: true as const }] }];
      expect(autoHitAt({ ...pub, actorSince: 10_000, events })).toBeGreaterThan(10_000 + LEAD_MS + FLIGHT_MS + BUST_HOLD_MS + BUST_CLOSE_MS);
    }
  });

  it("is due again for a player who receives The Zero by Steal", () => {
    let state = withDrawPile(createGame(two), [num("a", 5), num("z", 0, "ZERO"), action("STEAL"), num("b", 3)]);
    state = hit(state, "p1");
    state = hit(state, "p2"); // p2 draws The Zero
    state = hit(state, "p1"); // p1 draws Steal
    expect(autoHitAt(state.public)).toBeNull(); // still picking
    state = pickTargetCard(state, "p1", "p2", "z");
    state = hit(state, "p2");
    expect(state.public.players[state.public.currentPlayerIndex]!.id).toBe("p1");
    expect(autoHitAt(state.public)).not.toBeNull();
  });

  it("waits for a bust reveal to finish", () => {
    const pub = createGame(two).public;
    const events = [{ seq: 1, startAt: 10_000 + LEAD_MS, moves: [{ ...draw("a"), bust: true as const }] }];
    expect(autoHitAt({ ...pub, actorSince: 10_000, events })).toBeGreaterThan(10_000 + LEAD_MS + FLIGHT_MS + BUST_HOLD_MS + BUST_CLOSE_MS);
  });
});
