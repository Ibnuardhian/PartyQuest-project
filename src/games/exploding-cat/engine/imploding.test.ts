import { describe, expect, it } from "vitest";
import { IMPLODING_PACK, type CardType } from "../cards";
import { bombsInPile, drawRisk, RuleError } from "../rules";
import { advance, createGame, currentPlayerId, drawCard, playCard, playNope, reinsertBomb, syncTable, type GameState } from "./engine";
import { allCards, cardId, rig, seeded } from "./testing";

const ids = (count: number) => Array.from({ length: count }, (_, index) => `p${index + 1}`);
const start = (count: number, profile: "original" | "party-pack" = "original") => createGame(profile, ids(count), seeded(3), 0, { imploding: true });
const count = (state: GameState, type: CardType) => state.secret.drawPile.filter((card) => card.type === type).length;
const table = (hands: CardType[][], drawPile: CardType[]) => rig("original", hands, drawPile, true);
const faceUp = (state: GameState, index = 0) => {
  state.secret.drawPile[index]!.faceUp = true;
  syncTable(state);
  return state;
};
const resolve = (state: GameState) => advance(state, state.public.deadline!, seeded());
const play = (state: GameState, playerId: string, type: CardType) => playCard(state, playerId, cardId(state, playerId, type), {}, state.public.deadline! - 1);
const draw = (state: GameState) => drawCard(state, currentPlayerId(state), state.public.deadline! - 1);

describe("Imploding setup", () => {
  // Original has six Defuses: at most two spares go back, and none are left with six players.
  it.each([[2, 1, 2], [3, 1, 2], [6, 4, 0]] as const)("%i players: %i Exploding Cats, one Imploding Cat, one Defuse each and %i in the pile", (players, bombs, spares) => {
    const state = start(players);
    expect([count(state, "bomb"), count(state, "imploding"), count(state, "defuse")]).toEqual([bombs, 1, spares]);
    for (const hand of Object.values(state.secret.hands)) expect([hand.length, hand.filter((card) => card.type === "defuse").length]).toEqual([8, 1]);
    expect(bombsInPile(state.public)).toBe(bombs);
    expect(state.public).toMatchObject({ imploding: true, direction: 1, implodingFaceUp: false, implodingOnTop: false });
  });

  it("shuffles every spare Defuse into a Party Pack pile, as without the pack", () => {
    const state = start(4, "party-pack");
    // Four players use the half of Party Pack with seven Defuses; the other half stays in the box.
    expect(count(state, "defuse")).toBe(3);
  });

  it("adds the other nineteen cards of the pack to the box", () => {
    const state = start(4);
    const types = allCards(state).map((card) => card.type);
    for (const [type, extra] of Object.entries(IMPLODING_PACK)) {
      const base = { "alter-3": 0, "cat-feral": 0, "draw-bottom": 0, "targeted-attack": 0 }[type] ?? 0;
      expect(types.filter((other) => other === type).length, type).toBe(base + extra);
    }
  });

  it("seats six with the basic deck and ten with Party Pack, and refuses Good vs Evil", () => {
    expect(() => start(7)).toThrow("2-6");
    expect(start(10, "party-pack").public.players).toHaveLength(10);
    expect(() => createGame("good-vs-evil", ids(3), seeded(), 0, { imploding: true })).toThrow(RuleError);
    expect(() => createGame("original", ids(6), seeded(), 0)).toThrow("2-5");
  });
});

describe("drawing the Imploding Cat", () => {
  it("face down it is put back face up without a Defuse, and is seen once on top", () => {
    const before = table([["defuse"], ["skip"]], ["imploding", "shuffle", "bomb"]);
    let state = draw(before);
    expect(state.public).toMatchObject({ phase: "reinsert", implodingFaceUp: false, implodingOnTop: false });
    expect(state.secret.hands.p1).toHaveLength(1);
    expect(state.public.log.at(-1)!.kind).toBe("imploding");
    state = reinsertBomb(state, "p1", 1, state.public.deadline! - 1);
    expect(state.public).toMatchObject({ phase: "turn", implodingFaceUp: true, implodingOnTop: false });
    expect(currentPlayerId(state)).toBe("p2");
    expect(state.public.log.at(-1)!.kind).toBe("reinsert-imploding");
    // Face up but not on top: the one Exploding Cat is among the other two cards.
    expect(drawRisk(state.public)).toBe(50);
    state = draw(state);
    expect(state.public).toMatchObject({ implodingOnTop: true });
    expect(drawRisk(state.public)).toBe(100);
  });

  it("face up it eliminates at once, whatever the hand holds", () => {
    const state = draw(faceUp(table([["defuse", "nope"], ["skip"], ["skip"]], ["imploding", "bomb"])));
    expect(state.public.players[0]).toMatchObject({ alive: false, bomb: { type: "imploding" } });
    expect(state.public).toMatchObject({ phase: "turn", implodingFaceUp: false, implodingOnTop: false, danger: null });
    expect(currentPlayerId(state)).toBe("p2");
    expect(state.public.log.map((event) => event.kind)).toEqual(["imploded", "out"]);
    // It took no Exploding Cat with it: one of the game's one (three seats) is still in the pile.
    expect(bombsInPile(state.public)).toBe(1);
  });

  it("is deadly from the bottom too, and cannot be noped once drawn", () => {
    let state = faceUp(table([["draw-bottom"], ["nope"]], ["shuffle", "imploding"]), 1);
    expect(state.public).toMatchObject({ implodingFaceUp: true, implodingOnTop: false });
    state = resolve(play(state, "p1", "draw-bottom"));
    expect(state.public).toMatchObject({ phase: "game-over", winnerId: "p2" });
    expect(() => playNope(state, "p2", cardId(state, "p2", "nope"), 0)).toThrow(RuleError);
  });

  it("goes back at a random place when the turn and the placing time out", () => {
    let state = table([["skip"], ["skip"]], ["imploding", "shuffle", "favor"]);
    state = advance(state, state.public.deadline!, seeded());
    expect(state.public.phase).toBe("reinsert");
    state = advance(state, state.public.deadline!, seeded());
    expect(state.secret.drawPile.filter((card) => card.faceUp).map((card) => card.type)).toEqual(["imploding"]);
  });

  it("stays face up through a Shuffle", () => {
    const state = resolve(play(faceUp(table([["shuffle"], ["skip"]], ["imploding", "favor", "see-3", "skip"])), "p1", "shuffle"));
    expect(state.public.implodingFaceUp).toBe(true);
    expect(state.public.implodingOnTop).toBe(state.secret.drawPile[0]!.type === "imploding");
  });
});

describe("after an elimination while turns run backwards", () => {
  /** Seats p1..p4, direction -1, `current` on turn, and the face-up Imploding Cat on top. */
  const backwards = (current: number) => {
    const state = faceUp(table([["skip"], ["skip"], ["skip"], ["skip"]], ["imploding", "shuffle", "favor"]));
    state.public.direction = -1;
    state.public.currentPlayerIndex = current;
    return state;
  };

  it("goes to the seat before", () => {
    expect(currentPlayerId(draw(backwards(2)))).toBe("p2");
    expect(currentPlayerId(draw(backwards(0)))).toBe("p4");
  });

  it("drops the owed turns of an attacked player and goes to the seat before", () => {
    const attacked = backwards(2);
    Object.assign(attacked.public, { turnsOwed: 4, attacked: true });
    const state = draw(attacked);
    expect([currentPlayerId(state), state.public.turnsOwed, state.public.attacked]).toEqual(["p2", 1, false]);
  });
});

describe("a round stored before the pack existed", () => {
  it("plays on: forward, Reverse aside, with the new public fields filled in", () => {
    const state = table([["skip"], ["skip"], ["skip"]], ["shuffle", "favor"]);
    const stored = state.public as Partial<GameState["public"]>;
    delete stored.direction;
    delete stored.imploding;
    delete stored.implodingFaceUp;
    delete stored.implodingOnTop;
    const skipped = resolve(play(state, "p1", "skip"));
    expect(currentPlayerId(skipped)).toBe("p2");
    expect(skipped.public).toMatchObject({ implodingFaceUp: false, implodingOnTop: false });
    expect(drawRisk(state.public)).toBe(100);
    expect(currentPlayerId(draw(skipped))).toBe("p3");
  });
});

describe("Reverse", () => {
  const three = () => table([["reverse", "nope"], ["reverse", "attack"], ["reverse", "nope"]], ["shuffle", "favor", "see-3", "skip"]);

  it("turns the direction around and ends the turn without a draw", () => {
    const state = resolve(play(three(), "p1", "reverse"));
    expect(state.public).toMatchObject({ direction: -1, phase: "turn", drawPileCount: 4 });
    expect(currentPlayerId(state)).toBe("p3");
    expect(currentPlayerId(draw(state))).toBe("p2");
    expect(resolve(play(state, "p3", "reverse")).public.direction).toBe(1);
  });

  it("does nothing when noped", () => {
    let state = play(three(), "p1", "reverse");
    state = resolve(playNope(state, "p3", cardId(state, "p3", "nope"), state.public.deadline! - 1));
    expect(state.public).toMatchObject({ direction: 1, phase: "turn" });
    expect(currentPlayerId(state)).toBe("p1");
  });

  it("is a Skip at two players", () => {
    const state = resolve(play(table([["reverse"], ["skip"]], ["shuffle"]), "p1", "reverse"));
    expect(currentPlayerId(state)).toBe("p2");
  });

  it("ends one owed turn under an Attack, and the next Attack goes the new way", () => {
    let state = draw(three());
    state = resolve(play(state, "p2", "attack"));
    expect(state.public).toMatchObject({ turnsOwed: 2 });
    state = resolve(play(state, "p3", "reverse"));
    expect([currentPlayerId(state), state.public.turnsOwed, state.public.attacked, state.public.direction]).toEqual(["p3", 1, true, -1]);
    expect(currentPlayerId(draw(state))).toBe("p2");
  });
});

describe("a top card everyone has seen", () => {
  it("is no risk unless it is a Cat", () => {
    const table = { players: [], danger: null, imploding: false, streaking: false, drawPileCount: 3 };
    expect(drawRisk({ ...table, revealed: [{ id: "x", type: "skip" }] } as unknown as Parameters<typeof drawRisk>[0])).toBe(0);
  });
});
