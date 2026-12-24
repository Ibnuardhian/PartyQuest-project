import { describe, expect, it } from "vitest";
import { BUST_ANIMATION_MS, NineLivesRuleError, REVERSE_HOLD_MS, SUPER_STEAL_SELECT_MS, turnHeld, type Card, type NineLivesState } from "@/games/nine-lives/contract";
import { buildDeck, CARD_VARIANTS, deckComposition, totalAfter, validateDeck } from "@/games/nine-lives/deck";
import { advanceNineLives, applyNineLivesAction, autoPlayCard, autoPlayCurrentTurn, countAllCards, createNineLivesGame, describeBust, drawCounterLabel, randomSeatOrder, standings, validateNineLivesSettings } from "@/games/nine-lives/engine/engine";

const T0 = Date.UTC(2026, 11, 5, 12);

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const ids = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `p${index + 1}`, name: `Pemain ${index + 1}` }));
const newGame = (count = 3, settings: unknown = { playerSeconds: 180 }, seed = 1) => createNineLivesGame(ids(count), settings, { now: T0, random: seeded(seed) });

/** Cards by master-table row number for plotted scenarios; ids are unique within a plot (not limited to the real copies). */
function cardFactory() {
  const kinds = buildDeck();
  let next = 0;
  return (variantNo: number): Card => {
    const kind = kinds.find((card) => card.variantNo === variantNo);
    if (!kind) throw new Error(`unknown variant ${variantNo}`);
    next += 1;
    return { ...kind, id: `plot_${String(next).padStart(3, "0")}` };
  };
}

// Variant numbers from docs/02 §1.1.
const V = { MINUS2: 1, MINUS1: 2, REV0: 3, STEAL0: 4, ZERO: 5, REV1: 6, SKIP1: 7, STEAL1: 8, ONE: 9, SKIP2: 11, TWO: 13, THREE: 17, FOUR: 20, FIVE: 23, SIX: 25, SEVEN: 26, STEAL8: 27, SET0: 28, SET9: 29 };

/** Rebuilds the secret piles of a game so a scenario starts from an exact table. */
function plot(state: NineLivesState, setup: { hands?: Record<string, number[]>; scores?: Record<string, number>; draw?: number; total?: number; turn?: number }) {
  const next = structuredClone(state);
  const make = cardFactory();
  for (const player of next.public.players) {
    if (setup.hands?.[player.id]) next.secret.hands[player.id] = setup.hands[player.id]!.map(make);
    if (setup.scores?.[player.id] !== undefined) next.secret.scorePiles[player.id] = Array.from({ length: setup.scores[player.id]! }, () => make(V.ONE));
  }
  if (setup.draw !== undefined) next.secret.drawPile = Array.from({ length: setup.draw }, () => make(V.ZERO));
  next.secret.discardPile = [];
  if (setup.total !== undefined) next.public.currentTotal = setup.total;
  if (setup.turn !== undefined) {
    next.public.currentTurnIndex = setup.turn;
    next.public.clockPlayerId = next.public.players[setup.turn]!.id;
  }
  for (const player of next.public.players) {
    player.handCount = next.secret.hands[player.id]!.length;
    player.scoreCount = next.secret.scorePiles[player.id]!.length;
  }
  next.public.drawPileCount = next.secret.drawPile.length;
  return next;
}

const play = (state: NineLivesState, playerId: string, index = 0, now = T0 + 1000) =>
  applyNineLivesAction(state, { type: "play-card", playerId, cardId: state.secret.hands[playerId]![index]!.id }, { now });
const turnOf = (state: NineLivesState) => state.public.players[state.public.currentTurnIndex]!.id;
const score = (state: NineLivesState, playerId: string) => state.secret.scorePiles[playerId]!.length;

describe("Nine Lives deck (TASK-1.2)", () => {
  it("has 29 kinds and exactly 91 cards: 43 plain, 17 Curi 9, 13 Skip, 10 Reverse, 8 total setters", () => {
    expect(CARD_VARIANTS).toHaveLength(29);
    const deck = buildDeck();
    expect(validateDeck(deck)).toEqual({ total: 91, plain: 43, superSteal: 17, skip: 13, reverse: 10, setTotal: 8 });
    expect(deck[0]!.id).toBe("card_01");
    expect(deck[90]!.id).toBe("card_91");
    expect(new Set(deck.map((card) => card.id)).size).toBe(91);
  });

  it("rejects a drifted deck", () => {
    const broken = buildDeck().slice(1);
    expect(() => validateDeck(broken)).toThrow("tidak valid");
    expect(deckComposition(broken).total).toBe(90);
  });

  it("labels cards in Indonesian like the master table", () => {
    const deck = buildDeck();
    const label = (no: number) => deck.find((card) => card.variantNo === no)!;
    expect(label(V.MINUS2)).toMatchObject({ label: "-2", indonesianTitle: "Kurangi 2" });
    expect(label(V.REV0)).toMatchObject({ label: "+0", indonesianTitle: "REVERSE", effect: "REVERSE" });
    expect(label(V.ZERO)).toMatchObject({ label: "+0", indonesianTitle: "Tahan Angka" });
    expect(label(V.SKIP1)).toMatchObject({ label: "+1", indonesianTitle: "SKIP" });
    expect(label(V.STEAL8)).toMatchObject({ label: "+8", indonesianTitle: "CURI 9", colors: ["#D946EF"] });
    expect(label(V.SET0)).toMatchObject({ label: "SET KE 0", indonesianTitle: "Reset Total Jadi 0", value: 0 });
    expect(label(V.SET9)).toMatchObject({ label: "SET KE 9", indonesianTitle: "Langsung Jadi 9!", value: 0 });
  });

  it("computes the table total: add, subtract, negative, SET KE 0 and SET KE 9", () => {
    const deck = buildDeck();
    const of = (no: number) => deck.find((card) => card.variantNo === no)!;
    expect(totalAfter(3, of(V.FOUR))).toBe(7);
    expect(totalAfter(0, of(V.MINUS2))).toBe(-2);
    expect(totalAfter(8, of(V.SET0))).toBe(0);
    expect(totalAfter(-2, of(V.SET9))).toBe(9);
    // R8: no special rule after SET KE 9.
    expect(totalAfter(9, of(V.MINUS1))).toBe(8);
  });
});

describe("Nine Lives setup (TASK-2.1)", () => {
  it("deals 4 hidden and 4 score cards for 2 to 8 players, the rest is the draw pile", () => {
    for (let count = 2; count <= 8; count += 1) {
      const game = newGame(count, {}, count);
      expect(game.public.drawPileCount).toBe(91 - 8 * count);
      expect(game.public.initialDrawPileCount).toBe(91 - 8 * count);
      expect(game.public.players.every((player) => player.handCount === 4 && player.scoreCount === 4)).toBe(true);
      expect(countAllCards(game)).toBe(91);
      expect(drawCounterLabel(game)).toBe(`Kartu ke-0 dari ${91 - 8 * count}`);
    }
    expect(newGame(2).public.drawPileCount).toBe(75);
    expect(newGame(8).public.drawPileCount).toBe(27);
  });

  it("starts in PLAYING at total 0 with seat 1 to move and seat 1's chess clock running", () => {
    const game = newGame(4);
    expect(game.public).toMatchObject({ phase: "PLAYING", currentTotal: 0, currentTurnIndex: 0, direction: 1, clockPlayerId: "p1" });
    expect(Date.parse(game.public.phaseDeadlineAt!)).toBe(T0 + 180_000);
    expect(game.public.players.every((player) => player.clockRemainingMs === 180_000)).toBe(true);
  });

  it("validates player counts and the per-player time", () => {
    expect(() => newGame(1)).toThrow("2–8");
    expect(() => newGame(9)).toThrow("2–8");
    expect(() => createNineLivesGame([{ id: "a", name: "A" }, { id: "a", name: "B" }], {}, { now: T0 })).toThrow("unik");
    expect(validateNineLivesSettings(undefined)).toEqual({ playerSeconds: 0 });
    expect(validateNineLivesSettings({ playerSeconds: 300 })).toEqual({ playerSeconds: 300 });
    expect(validateNineLivesSettings({ playerSeconds: 0 })).toEqual({ playerSeconds: 0 });
    for (const playerSeconds of [1, 59, 901, -60, 120.5, "180"]) expect(() => validateNineLivesSettings({ playerSeconds })).toThrow(NineLivesRuleError);
  });

  it("R3: seats each game in a random order without dropping or doubling anyone", () => {
    const players = ["a", "b", "c", "d", "e"];
    const shuffled = randomSeatOrder(players, seeded(7));
    expect([...shuffled].sort()).toEqual(players);
    expect(players).toEqual(["a", "b", "c", "d", "e"]);
    const firsts = new Set(Array.from({ length: 30 }, (_, seed) => randomSeatOrder(players, seeded(seed + 1))[0]));
    expect(firsts.size).toBeGreaterThan(1);
  });

  it("keeps hands and the draw order out of the public state", () => {
    const game = newGame(3);
    const text = JSON.stringify(game.public);
    for (const card of Object.values(game.secret.hands).flat()) expect(text).not.toContain(card.id);
    expect(game.public.topDiscardCard).toBeNull();
  });
});

describe("Nine Lives turns and card effects (TASK-2.2)", () => {
  it("plays a safe card, refills the hand to 4, and passes the turn clockwise", () => {
    let game = plot(newGame(3), { hands: { p1: [V.THREE, V.ONE, V.ONE, V.ONE] }, total: 2 });
    game = play(game, "p1");
    expect(game.public.currentTotal).toBe(5);
    expect(game.secret.hands.p1).toHaveLength(4);
    expect(game.public.cardsDrawnFromPile).toBe(1);
    expect(turnOf(game)).toBe("p2");
    expect(game.public.topDiscardCard?.label).toBe("+3");
    expect(game.public.lastPlayedByPlayerId).toBe("p1");
  });

  it("Reverse flips the direction; with 2 players the turn still goes to the opponent", () => {
    let three = plot(newGame(3), { hands: { p1: [V.REV1, V.ONE, V.ONE, V.ONE] } });
    three = play(three, "p1");
    expect(three.public.direction).toBe(-1);
    expect(turnOf(three)).toBe("p3");
    expect(three.public.lastEffect).toMatchObject({ seq: 1, kind: "REVERSE", byPlayerId: "p1", skippedPlayerId: null, direction: -1 });
    let two = plot(newGame(2), { hands: { p1: [V.REV0, V.ONE, V.ONE, V.ONE] } });
    two = play(two, "p1");
    expect(two.public.direction).toBe(-1);
    expect(turnOf(two)).toBe("p2");
  });

  it("Skip skips one player; with 2 players the turn comes straight back", () => {
    let three = plot(newGame(3), { hands: { p1: [V.SKIP2, V.ONE, V.ONE, V.ONE] } });
    three = play(three, "p1");
    expect(turnOf(three)).toBe("p3");
    expect(three.public.lastEffect).toEqual({ seq: 1, kind: "SKIP", byPlayerId: "p1", skippedPlayerId: "p2", direction: 1 });
    let two = plot(newGame(2), { hands: { p1: [V.SKIP1, V.ONE, V.ONE, V.ONE] } });
    two = play(two, "p1");
    expect(turnOf(two)).toBe("p1");
    expect(two.public.clockPlayerId).toBe("p1");
    expect(two.public.lastEffect).toMatchObject({ kind: "SKIP", skippedPlayerId: "p2" });
  });

  it("allows a negative total and resets with SET KE 0", () => {
    let game = plot(newGame(2), { hands: { p1: [V.MINUS2, V.ONE, V.ONE, V.ONE], p2: [V.SET0, V.ONE, V.ONE, V.ONE] } });
    game = play(game, "p1");
    expect(game.public.currentTotal).toBe(-2);
    game = plot(game, { total: 8 });
    game = play(game, "p2");
    expect(game.public.currentTotal).toBe(0);
  });
});

describe("Nine Lives bust and steals (TASK-2.3)", () => {
  it("lets the last player who played rob 4 score cards and the whole discard pile, then the bust player opens a new round", () => {
    let game = plot(newGame(3), { hands: { p1: [V.FOUR, V.ONE, V.ONE, V.ONE], p2: [V.SIX, V.ONE, V.ONE, V.ONE] }, scores: { p1: 4, p2: 6, p3: 4 } });
    game = play(game, "p1");
    expect(game.public.currentTotal).toBe(4);
    game = play(game, "p2", 0, T0 + 2000);
    // 4 + 6 = 10: MELEDAK.
    expect(game.public.phase).toBe("BUST_ANIMATION");
    expect(game.public.lastBust).toMatchObject({ bustPlayerId: "p2", bustTotal: 10, receiverPlayerId: "p1", victimPlayerId: "p2", stolenScoreCards: 4, sweptDiscardCards: 2, superSteal: false });
    expect(score(game, "p1")).toBe(4 + 4 + 2);
    expect(score(game, "p2")).toBe(2);
    expect(game.public.currentTotal).toBe(0);
    expect(game.public.discardPileCount).toBe(0);
    expect(game.secret.hands.p2).toHaveLength(4);
    expect(game.public.clockPlayerId).toBeNull();
    expect(describeBust(game, game.public.lastBust!)).toContain("meledak di 10");
    expect(game.public.stats?.p2).toMatchObject({ busts: 1, bustStreak: 1, bestBustStreak: 1 });
    expect(game.public.stats?.p1).toMatchObject({ busts: 0, biggestGain: 6, pointsStolen: 4 });
    // After the pause the bust player starts the next round with their clock running.
    expect(advanceNineLives(game, { now: T0 + 2000 + BUST_ANIMATION_MS - 1 })).toBeNull();
    game = advanceNineLives(game, { now: T0 + 2000 + BUST_ANIMATION_MS })!;
    expect(game.public).toMatchObject({ phase: "PLAYING", clockPlayerId: "p2" });
    expect(turnOf(game)).toBe("p2");
  });

  it("takes whatever is left when the victim has fewer than 4 score cards", () => {
    let game = plot(newGame(2), { hands: { p1: [V.SET9, V.ONE, V.ONE, V.ONE], p2: [V.ONE, V.ONE, V.ONE, V.ONE] }, scores: { p1: 0, p2: 2 } });
    game = play(game, "p1");
    game = play(game, "p2");
    expect(game.public.lastBust).toMatchObject({ receiverPlayerId: "p1", stolenScoreCards: 2 });
    expect(score(game, "p2")).toBe(0);
  });

  it("gives the steal to the opponent, not the bust player, after a 2-player Skip chain (K4)", () => {
    let game = plot(newGame(2), { hands: { p1: [V.ONE, V.ONE, V.ONE, V.ONE], p2: [V.SKIP2, V.SEVEN, V.ONE, V.ONE] } });
    game = play(game, "p1");
    game = play(game, "p2");
    expect(turnOf(game)).toBe("p2");
    // 1 + 2 + 7 = 10: p2 busts right after their own Skip (the +7 is first in hand after the Skip left it).
    game = play(game, "p2", 0);
    expect(game.public.lastBust).toMatchObject({ bustPlayerId: "p2", receiverPlayerId: "p1" });
  });

  it("Curi 9: the next player's bust lets the owner rob up to 9 cards from any opponent they pick", () => {
    let game = plot(newGame(3), { hands: { p1: [V.STEAL1, V.ONE, V.ONE, V.ONE], p2: [V.SET9, V.ONE, V.ONE, V.ONE], p3: [V.ONE, V.ONE, V.ONE, V.ONE] }, scores: { p1: 4, p2: 4, p3: 12 }, total: 7 });
    game = play(game, "p1");
    expect(game.public.activeSuperStealByPlayerId).toBe("p1");
    // p2 plays SET KE 9: safe, so p1's Curi 9 expires.
    game = play(game, "p2");
    expect(game.public.activeSuperStealByPlayerId).toBeNull();

    let armed = plot(newGame(3), { hands: { p1: [V.STEAL1, V.ONE, V.ONE, V.ONE], p2: [V.FIVE, V.ONE, V.ONE, V.ONE] }, scores: { p1: 4, p2: 4, p3: 12 }, total: 7 });
    armed = play(armed, "p1");
    armed = play(armed, "p2", 0, T0 + 4000);
    expect(armed.public).toMatchObject({ phase: "SUPER_STEAL_SELECT", activeSuperStealByPlayerId: "p1", stealTargetIds: ["p2", "p3"], clockPlayerId: null });
    expect(Date.parse(armed.public.phaseDeadlineAt!)).toBe(T0 + 4000 + SUPER_STEAL_SELECT_MS);
    expect(() => applyNineLivesAction(armed, { type: "pick-steal-target", playerId: "p2", targetPlayerId: "p3" }, { now: T0 + 5000 })).toThrow("pemilik Curi 9");
    expect(() => applyNineLivesAction(armed, { type: "pick-steal-target", playerId: "p1", targetPlayerId: "p1" }, { now: T0 + 5000 })).toThrow("Target tidak sah");
    const robbed = applyNineLivesAction(armed, { type: "pick-steal-target", playerId: "p1", targetPlayerId: "p3" }, { now: T0 + 5000 });
    expect(robbed.public.lastBust).toMatchObject({ superSteal: true, receiverPlayerId: "p1", victimPlayerId: "p3", stolenScoreCards: 9, sweptDiscardCards: 2 });
    expect(score(robbed, "p3")).toBe(3);
    expect(score(robbed, "p1")).toBe(4 + 9 + 2);
    expect(robbed.public.phase).toBe("BUST_ANIMATION");
    expect(turnOf(robbed)).toBe("p2");
  });

  it("Curi 9 timeout robs the opponent with the most points; ties are random", () => {
    let game = plot(newGame(4), { hands: { p1: [V.STEAL0, V.ONE, V.ONE, V.ONE], p2: [V.SEVEN, V.ONE, V.ONE, V.ONE] }, scores: { p1: 1, p2: 3, p3: 6, p4: 6 }, total: 5 });
    game = play(game, "p1");
    game = play(game, "p2", 0, T0 + 3000);
    expect(game.public.stealTargetIds).toEqual(["p2", "p3", "p4"]);
    const first = advanceNineLives(game, { now: T0 + 3000 + SUPER_STEAL_SELECT_MS, random: () => 0 })!;
    const second = advanceNineLives(game, { now: T0 + 3000 + SUPER_STEAL_SELECT_MS, random: () => 0.99 })!;
    expect(first.public.lastBust?.victimPlayerId).toBe("p3");
    expect(second.public.lastBust?.victimPlayerId).toBe("p4");
    expect(first.public.lastBust?.stolenScoreCards).toBe(6);
  });

  it("Curi 9 with nobody to rob still sweeps the discard pile to its owner", () => {
    let game = plot(newGame(2), { hands: { p1: [V.STEAL0, V.ONE, V.ONE, V.ONE], p2: [V.SET9, V.SEVEN, V.ONE, V.ONE] }, scores: { p1: 0, p2: 0 }, total: 5 });
    game = play(game, "p1");
    game = play(game, "p2", 1);
    expect(game.public.phase).toBe("BUST_ANIMATION");
    expect(game.public.lastBust).toMatchObject({ superSteal: true, receiverPlayerId: "p1", victimPlayerId: null, stolenScoreCards: 0, sweptDiscardCards: 2 });
  });
});

describe("Nine Lives game end (TASK-2.4)", () => {
  it("stops drawing when the draw pile is empty and ends when a player plays their last card safely", () => {
    let game = plot(newGame(2), { hands: { p1: [V.ONE], p2: [V.ONE, V.ONE] }, draw: 0, scores: { p1: 5, p2: 5 } });
    game = play(game, "p1");
    expect(game.public).toMatchObject({ phase: "GAME_OVER", endReason: "hand-empty", winnerIds: ["p1", "p2"] });
    expect(standings(game).map((row) => row.rank)).toEqual([1, 1]);
  });

  it("runs the steal first when someone busts with an empty draw pile, then ends (R10)", () => {
    let game = plot(newGame(3), { hands: { p1: [V.FIVE, V.ONE], p2: [V.FIVE, V.ONE], p3: [V.ONE] }, draw: 0, scores: { p1: 2, p2: 6, p3: 3 } });
    game = play(game, "p1");
    expect(game.secret.hands.p1).toHaveLength(1);
    game = play(game, "p2");
    expect(game.public).toMatchObject({ phase: "GAME_OVER", endReason: "bust-after-empty-pile", winnerIds: ["p1"] });
    expect(score(game, "p1")).toBe(2 + 4 + 2);
    expect(standings(game)[0]).toMatchObject({ playerId: "p1", rank: 1, score: 8 });
  });

  it("ends right after the bust player draws the very last card (R10)", () => {
    let game = plot(newGame(2), { hands: { p1: [V.FIVE, V.ONE, V.ONE, V.ONE], p2: [V.FIVE, V.ONE, V.ONE, V.ONE] }, draw: 2 });
    game = play(game, "p1");
    game = play(game, "p2");
    expect(game.public.drawPileCount).toBe(0);
    expect(game.public.phase).toBe("GAME_OVER");
  });

  it("refuses every action once the game is over", () => {
    let game = plot(newGame(2), { hands: { p1: [V.ONE], p2: [V.ONE] }, draw: 0 });
    game = play(game, "p1");
    expect(() => play(game, "p2")).toThrow("sudah selesai");
    expect(advanceNineLives(game, { now: T0 + 10_000_000 })).toBeNull();
  });
});

describe("Nine Lives chess clock (K3, K6, K10)", () => {
  it("books only the time used on your own turn", () => {
    let game = plot(newGame(2), { hands: { p1: [V.ONE, V.ONE, V.ONE, V.ONE], p2: [V.ONE, V.ONE, V.ONE, V.ONE] } });
    game = play(game, "p1", 0, T0 + 30_000);
    expect(game.public.players[0]!.clockRemainingMs).toBe(150_000);
    expect(game.public.clockPlayerId).toBe("p2");
    expect(Date.parse(game.public.phaseDeadlineAt!)).toBe(T0 + 30_000 + 180_000);
    game = play(game, "p2", 0, T0 + 40_000);
    expect(game.public.players[1]!.clockRemainingMs).toBe(170_000);
    expect(Date.parse(game.public.phaseDeadlineAt!)).toBe(T0 + 40_000 + 150_000);
  });

  it("plays the lowest safe card automatically when the clock runs out, and refuses a late manual play", () => {
    let game = plot(newGame(2), { hands: { p1: [V.SEVEN, V.SET9, V.TWO, V.MINUS1] }, total: 6 });
    const deadline = T0 + 180_000;
    expect(() => play(game, "p1", 0, deadline)).toThrow("Waktumu habis");
    expect(advanceNineLives(game, { now: deadline - 1 })).toBeNull();
    game = advanceNineLives(game, { now: deadline })!;
    expect(game.public.topDiscardCard?.label).toBe("-1");
    expect(game.public.currentTotal).toBe(5);
    expect(game.public.players[0]!.clockRemainingMs).toBe(0);
    expect(game.public.clockPlayerId).toBe("p2");
    expect(game.public.clockStartedAt).toBe(new Date(deadline).toISOString());
  });

  it("picks the lowest card when every card busts, and treats SET KE 9 as 9", () => {
    const make = cardFactory();
    const hand = [make(V.SEVEN), make(V.SIX), make(V.SET9)];
    // At 9 only SET KE 9 keeps the total safe.
    expect(autoPlayCard(hand, 9)!.label).toBe("SET KE 9");
    expect(autoPlayCard(hand, 2)!.label).toBe("+6");
    // Every card busts: the lowest one.
    expect(autoPlayCard([make(V.SEVEN), make(V.SIX)], 9)!.label).toBe("+6");
    // SET KE 9 ranks as 9, so a safe +7 comes first.
    expect(autoPlayCard([make(V.SET9), make(V.SEVEN)], 0)!.label).toBe("+7");
    expect(autoPlayCard([], 0)).toBeNull();
  });

  it("does not run any clock while a Curi 9 victim is picked or during the bust pause", () => {
    let game = plot(newGame(3), { hands: { p1: [V.STEAL1, V.ONE, V.ONE, V.ONE], p2: [V.FIVE, V.ONE, V.ONE, V.ONE] }, scores: { p1: 4, p2: 4, p3: 4 }, total: 7 });
    game = play(game, "p1", 0, T0 + 1000);
    game = play(game, "p2", 0, T0 + 2000);
    const clocks = game.public.players.map((player) => player.clockRemainingMs);
    game = advanceNineLives(game, { now: T0 + 2000 + SUPER_STEAL_SELECT_MS + BUST_ANIMATION_MS })!;
    expect(game.public.phase).toBe("PLAYING");
    expect(game.public.players.map((player) => player.clockRemainingMs)).toEqual(clocks);
    expect(game.public.clockStartedAt).toBe(new Date(T0 + 2000 + SUPER_STEAL_SELECT_MS + BUST_ANIMATION_MS).toISOString());
  });

  it("replays overdue steps in order when nobody asked for a long time", () => {
    let game = plot(newGame(2), { hands: { p1: [V.ONE, V.ONE], p2: [V.ONE, V.ONE] }, draw: 0 }, );
    game = advanceNineLives(game, { now: T0 + 10 * 180_000 })!;
    // p1 and p2 each auto-play once at their own deadlines, then p1 empties their hand.
    expect(game.public.phase).toBe("GAME_OVER");
    expect(game.public.endReason).toBe("hand-empty");
  });
});

describe("Nine Lives invalid actions", () => {
  it("rejects plays out of turn, cards not in hand, and unknown players", () => {
    const game = newGame(3);
    const p2Card = game.secret.hands.p2![0]!.id;
    expect(() => applyNineLivesAction(game, { type: "play-card", playerId: "p2", cardId: p2Card }, { now: T0 })).toThrow("Bukan giliranmu");
    expect(() => applyNineLivesAction(game, { type: "play-card", playerId: "p1", cardId: p2Card }, { now: T0 })).toThrow("tidak ada di tanganmu");
    expect(() => applyNineLivesAction(game, { type: "play-card", playerId: "x", cardId: p2Card }, { now: T0 })).toThrow("tidak ditemukan");
    expect(() => applyNineLivesAction(game, { type: "pick-steal-target", playerId: "p1", targetPlayerId: "p2" }, { now: T0 })).toThrow("Tidak ada Curi 9");
  });

  it("never mutates the input state", () => {
    const game = newGame(3);
    const before = JSON.stringify(game);
    play(game, "p1");
    advanceNineLives(game, { now: T0 + 10_000_000 });
    expect(JSON.stringify(game)).toBe(before);
  });
});

describe("Nine Lives full games", () => {
  it("always finishes with all 91 cards accounted for, for 2 to 8 players", () => {
    for (let count = 2; count <= 8; count += 1) {
      for (let seed = 1; seed <= 8; seed += 1) {
        const random = seeded(seed * 100 + count);
        let game = createNineLivesGame(ids(count), {}, { now: T0, random });
        let now = T0;
        for (let moves = 0; moves < 2000 && game.public.phase !== "GAME_OVER"; moves += 1) {
          now += 1000;
          const after = advanceNineLives(game, { now, random });
          if (after) { game = after; continue; }
          if (turnHeld(game.public, now)) continue;
          if (game.public.phase === "PLAYING") {
            const playerId = turnOf(game);
            const hand = game.secret.hands[playerId]!;
            game = applyNineLivesAction(game, { type: "play-card", playerId, cardId: hand[Math.floor(random() * hand.length)]!.id }, { now });
          } else if (game.public.phase === "SUPER_STEAL_SELECT") {
            const targets = game.public.stealTargetIds;
            game = applyNineLivesAction(game, { type: "pick-steal-target", playerId: game.public.activeSuperStealByPlayerId!, targetPlayerId: targets[Math.floor(random() * targets.length)]! }, { now });
          }
          expect(countAllCards(game)).toBe(91);
        }
        expect(game.public.phase).toBe("GAME_OVER");
        expect(game.public.winnerIds.length).toBeGreaterThan(0);
        expect(game.public.drawPileCount).toBe(0);
      }
    }
  }, 60_000);
});

describe("auto-play for an offline turn (K6)", () => {
  const players = [{ id: "a", name: "Ayu" }, { id: "b", name: "Budi" }];
  it("plays the lowest safe card now, charges the clock, and passes the turn", () => {
    const state = createNineLivesGame(players, { playerSeconds: 180 }, { now: 0, random: () => 0.3 });
    const expected = autoPlayCard(state.secret.hands.a!, state.public.currentTotal)!;
    const next = autoPlayCurrentTurn(state, { now: 50_000 })!;
    expect(next.secret.hands.a!.some((card) => card.id === expected.id)).toBe(false);
    expect(next.public.lastPlayedByPlayerId).toBe("a");
    expect(next.public.players[0]!.clockRemainingMs).toBe(180_000 - 50_000);
    expect(countAllCards(next)).toBe(91);
  });
  it("ends the game when the player has no card left, and does nothing outside PLAYING", () => {
    const state = createNineLivesGame(players, { playerSeconds: 180 }, { now: 0, random: () => 0.3 });
    state.secret.drawPile.push(...state.secret.hands.a!.splice(0));
    expect(autoPlayCurrentTurn(state, { now: 1_000 })!.public.phase).toBe("GAME_OVER");
    expect(autoPlayCurrentTurn({ ...state, public: { ...state.public, phase: "BUST_ANIMATION" } }, { now: 1_000 })).toBeNull();
  });
});

describe("Santai mode (no clock)", () => {
  it("has no deadline, never auto-plays, and still lets players act", () => {
    const state = newGame(3, { playerSeconds: 0 });
    expect(state.public.untimed).toBe(true);
    expect(state.public.phaseDeadlineAt).toBeNull();
    expect(advanceNineLives(state, { now: T0 + 3_600_000 })).toBeNull();
    const card = state.secret.hands.p1![0]!;
    const next = applyNineLivesAction(state, { type: "play-card", playerId: "p1", cardId: card.id }, { now: T0 + 3_600_000 });
    expect(next.public.phase === "PLAYING" || next.public.phase === "BUST_ANIMATION").toBe(true);
  });
  it("is the default; Rapid keeps a 3-minute clock", () => {
    expect(newGame(3, {}).public.untimed).toBe(true);
    const state = newGame(3, { playerSeconds: 180 });
    expect(state.public.untimed).toBe(false);
    expect(state.public.phaseDeadlineAt).toBe(new Date(T0 + 180_000).toISOString());
  });
});

describe("host restart", () => {
  it("ends the running game without winners", () => {
    const state = newGame(3, { playerSeconds: 180 });
    const next = applyNineLivesAction(state, { type: "restart-game", playerId: "p1" }, { now: T0 + 1000 });
    expect(next.public.phase).toBe("GAME_OVER");
    expect(next.public.endReason).toBe("host-restart");
    expect(next.public.winnerIds).toEqual([]);
    expect(next.public.phaseDeadlineAt).toBeNull();
  });
});

describe("REVERSE hold", () => {
  const reversed = (playerSeconds: number) => play(plot(newGame(3, { playerSeconds }), { hands: { p1: [V.REV1, V.ONE], p3: [V.ONE, V.ONE] }, turn: 0 }), "p1");
  const start = T0 + 1000 + REVERSE_HOLD_MS;

  it.each([0, 180])("refuses the next player until the hold ends, without running their clock (%i s)", (playerSeconds) => {
    const game = reversed(playerSeconds);
    expect(game.public.clockPlayerId).toBe("p3");
    expect(game.public.clockStartedAt).toBe(new Date(start).toISOString());
    expect(game.public.phaseDeadlineAt).toBe(playerSeconds ? new Date(start + playerSeconds * 1000).toISOString() : null);
    expect(() => play(game, "p3", 0, start - 1)).toThrow(NineLivesRuleError);
    expect(advanceNineLives(game, { now: start - 1 })).toBeNull();
    const next = play(game, "p3", 0, start + 500);
    expect(next.public.players[2]!.clockRemainingMs).toBe(playerSeconds ? playerSeconds * 1000 - 500 : 0);
  });

  it("does not hold a SKIP", () => {
    const game = play(plot(newGame(3), { hands: { p1: [V.SKIP1, V.ONE] }, turn: 0 }), "p1");
    expect(game.public.clockStartedAt).toBe(new Date(T0 + 1000).toISOString());
  });
});
