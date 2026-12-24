import { beforeEach, describe, expect, it } from "vitest";
import type { Card, Flip7PublicState } from "@/games/flip-7-vengeance/contract";
import { resetCardIds } from "@/games/flip-7-vengeance/deck";
import { chooseFlip7Bonus, createGame, hit, pickTargetCard, stay, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { isTableSpeaker, moveCues, soundsFor } from "@/games/flip-7-vengeance/ui/table-sounds";
import { SFX_KEYS } from "@/games/flip-7-vengeance/ui/sfx";
import pack from "@/games/flip-7-vengeance/sfx/sfx-pack.json";

beforeEach(() => resetCardIds());

const players = [
  { id: "p1", name: "Ayu" },
  { id: "p2", name: "Budi" },
];

function withDrawPile(state: Flip7EngineState, cards: Card[]): Flip7EngineState {
  return { ...state, drawPile: cards, public: { ...state.public, drawPileCount: cards.length } };
}

const num = (value: number, special: "ZERO" | "UNLUCKY_7" | "LUCKY_13" | null = null): Card => ({ kind: "NUMBER", id: `n${value}-${Math.random()}`, value, special });
const action = (kind: "JUST_ONE_MORE" | "FLIP_FOUR" | "SWAP" | "STEAL" | "DISCARD"): Card => ({ kind: "ACTION", id: `a-${Math.random()}`, action: kind });
const keys = (cues: Array<{ key: string }>) => cues.map((cue) => cue.key);
/** What the TV plays for one operation: its cards leaving and arriving, then the change on the table. */
const heard = (before: Flip7PublicState, after: Flip7PublicState) => {
  const moves = after.events!.at(-1)!.moves;
  return [...moveCues(moves, false), ...moveCues(moves, true), ...keys(soundsFor(before, after, { mode: "tv" }))];
};
/** STAY needs a number card in the row. */
const withHand = (state: Flip7EngineState): Flip7EngineState => ({ ...state, public: { ...state.public, players: state.public.players.map((player, index) => (index === 0 ? { ...player, numberCards: [num(1)] } : player)) } });

describe("soundsFor", () => {
  it("fires draw on HIT", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    const before = state.public;
    state = hit(state, "p1");
    expect(heard(before, state.public)).toEqual(["draw"]);
  });

  it("fires stay on STAY", () => {
    let state = withHand(createGame(players));
    const before = state.public;
    state = stay(state, "p1");
    expect(keys(soundsFor(before, state.public, { mode: "tv" }))).toEqual(["stay"]);
  });

  it("fires bust when a duplicate draw busts the drawing player", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5), num(5)]);
    state = hit(state, "p1"); // p1 draws a 5
    state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    const before = state.public;
    state = hit(state, "p1"); // p1 draws a second 5 -> Bust
    expect(heard(before, state.public)).toEqual(["draw", "bust"]);
  });

  it("fires flip7 once a player reaches 7 distinct number cards", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(1), num(2), num(3), num(4), num(5), num(6), num(7)]);
    for (let round = 0; round < 6; round += 1) {
      state = hit(state, "p1");
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    }
    const before = state.public;
    state = hit(state, "p1"); // the 7th distinct card: Flip 7
    expect(heard(before, state.public)).toEqual(["draw", "flip7"]);
  });

  it("fires unlucky7 alongside draw when the Unlucky 7 card clears the row", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(7, "UNLUCKY_7")]);
    const before = state.public;
    state = hit(state, "p1");
    expect(heard(before, state.public)).toEqual(["draw", "unlucky7"]);
  });

  it("fires play and steal-swap when a Steal completes", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(9)]);
    state = hit(state, "p1"); // p1 holds a card for p2 to steal; turn passes on to p2
    state = withDrawPile(state, [action("STEAL")]);
    // Only p1 is a legal Steal target, so `hit` auto-resolves the player pick and pauses for the card pick.
    state = hit(state, "p2");
    expect(state.public.phase).toBe("PENDING_TARGET_CARD");
    const before = state.public;
    state = pickTargetCard(state, "p2", "p1", state.public.players[0].numberCards[0]!.id);
    expect(keys(soundsFor(before, state.public, { mode: "tv" }))).toEqual(["play", "steal-swap"]);
  });

  it("fires play only for a Discard", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(9)]);
    state = hit(state, "p1"); // p1 holds a card for p2 to discard; turn passes on to p2
    state = withDrawPile(state, [action("DISCARD")]);
    // Only p1 has a card to Discard, so `hit` auto-resolves the player pick and pauses for the card pick.
    state = hit(state, "p2");
    expect(state.public.phase).toBe("PENDING_TARGET_CARD");
    const before = state.public;
    state = pickTargetCard(state, "p2", "p1", state.public.players[0].numberCards[0]!.id);
    expect(keys(soundsFor(before, state.public, { mode: "tv" }))).toEqual(["play"]);
  });

  it("fires brutal-strike when a Brutal Mode Flip 7 bonus strikes an opponent", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: true });
    state = withDrawPile(state, [num(1), num(2), num(3), num(4), num(5), num(6), num(7)]);
    for (let round = 0; round < 6; round += 1) {
      state = hit(state, "p1");
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    }
    state = hit(state, "p1"); // the 7th card: pauses for the +15/-15 choice
    expect(state.public.phase).toBe("PENDING_BRUTAL_FLIP7_CHOICE");
    const before = state.public;
    state = chooseFlip7Bonus(state, "p1", "opponent", "p2");
    expect(keys(soundsFor(before, state.public, { mode: "tv" }))).toEqual(["brutal-strike"]);
  });

  it("does not fire brutal-strike for the self-bonus choice", () => {
    let state = createGame(players, { targetScore: 200, brutalMode: true });
    state = withDrawPile(state, [num(1), num(2), num(3), num(4), num(5), num(6), num(7)]);
    for (let round = 0; round < 6; round += 1) {
      state = hit(state, "p1");
      state = { ...state, public: { ...state.public, currentPlayerIndex: 0 } };
    }
    state = hit(state, "p1");
    const before = state.public;
    state = chooseFlip7Bonus(state, "p1", "self");
    expect(keys(soundsFor(before, state.public, { mode: "tv" }))).toEqual([]);
  });

  it("fires turn only for the viewer whose turn it now is, not the table or anyone else", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    const before = state.public;
    state = hit(state, "p1"); // p1's turn ends; it becomes p2's turn
    expect(heard(before, state.public)).toEqual(["draw"]);
    expect(keys(soundsFor(before, state.public, { mode: "phone", viewerId: "p2" }))).toEqual(["turn"]);
    expect(keys(soundsFor(before, state.public, { mode: "phone", viewerId: "p1" }))).toEqual([]);
  });

  it("without a TV, the host phone also plays the table-wide cues", () => {
    let state = withHand(createGame(players));
    const before = state.public;
    state = stay(state, "p1");
    expect(isTableSpeaker({ mode: "phone", tvConnected: false, isHost: true })).toBe(true); // also gates the card cues
    expect(isTableSpeaker({ mode: "phone", tvConnected: true, isHost: true })).toBe(false);
    expect(keys(soundsFor(before, state.public, { mode: "phone", viewerId: "p1", tvConnected: false, isHost: true }))).toEqual(["stay"]);
    expect(keys(soundsFor(before, state.public, { mode: "phone", viewerId: "p2", tvConnected: false, isHost: false }))).toEqual(["turn"]);
  });

  it("with a TV connected, the host phone gets no table-wide cues", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    const before = state.public;
    state = hit(state, "p1");

    expect(keys(soundsFor(before, state.public, { mode: "phone", viewerId: "p1", tvConnected: true, isHost: true }))).toEqual([]);
    expect(keys(soundsFor(before, state.public, { mode: "phone", viewerId: "p2", tvConnected: true, isHost: false }))).toEqual(["turn"]);
  });

  it("does not refire when the same lastAction.seq is diffed again", () => {
    let state = createGame(players);
    state = withDrawPile(state, [num(5)]);
    const before = state.public;
    state = hit(state, "p1");
    const after: Flip7PublicState = { ...state.public };
    expect(keys(soundsFor(after, after, { mode: "tv" }))).toEqual([]);
    expect(keys(soundsFor(before, before, { mode: "tv" }))).toEqual([]);
  });

  it("sounds a card played onto a row, and nothing for a number card changing rows", () => {
    const five = num(5);
    expect(moveCues([{ card: action("FLIP_FOUR"), from: "p1", to: "p2" }], false)).toEqual(["play"]);
    expect(moveCues([{ card: action("STEAL"), from: "deck", to: "p1" }], false)).toEqual(["draw"]);
    expect(moveCues([{ card: five, from: "p1", to: "p2" }, { card: five, from: "p2", to: "p1", together: true }], false)).toEqual([]);
    expect(moveCues([{ card: num(7, "UNLUCKY_7"), from: "p1", to: "discard" }], true)).toEqual([]);
  });

  it("has an ElevenLabs prompt for every sound key", () => {
    expect(pack.items.map((item) => item.key).sort()).toEqual([...SFX_KEYS].sort());
    for (const item of pack.items) expect(item.duration).toBeGreaterThanOrEqual(0.5);
  });
});
