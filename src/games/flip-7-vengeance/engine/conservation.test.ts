import { describe, expect, it } from "vitest";
import { pcg32 } from "@/games/flip-7-vengeance/pcg";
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

const players = ["a", "b", "c", "d"].map((id) => ({ id, name: id }));

function cardsInGame(state: Flip7EngineState): string[] {
  const pending = state.public.pendingAction;
  return [
    ...state.drawPile,
    ...state.discardPile,
    ...state.public.players.flatMap((player) => [...player.numberCards, ...player.modifiers]),
    ...state.public.deferredQueue.map((item) => item.card),
    ...(pending ? [pending.card] : []),
  ].map((card) => card.id);
}

function moves(state: Flip7EngineState): Array<() => Flip7EngineState> {
  const { phase, players: seats, currentPlayerIndex, pendingAction, pendingBrutalFlip7 } = state.public;
  if (phase === "ROUND_OVER") return [() => startNextRound(state)];
  if (phase === "DRAWING") {
    const id = seats[currentPlayerIndex]!.id;
    return [() => hit(state, id), () => hit(state, id), () => stay(state, id)];
  }
  if (phase === "PENDING_BRUTAL_FLIP7_CHOICE") return [() => chooseFlip7Bonus(state, pendingBrutalFlip7!.playerId, "self")];
  if (phase === "PENDING_TARGET_PLAYER") return seats.map((target) => () => pickTargetPlayer(state, pendingAction!.actorId, target.id));
  return seats.flatMap((target) => [...target.numberCards, ...target.modifiers].map((card) => () => pickTargetCard(state, pendingAction!.actorId, target.id, card.id)));
}

/** Tries the moves from a random start until the engine accepts one. */
function step(state: Flip7EngineState, random: () => number): Flip7EngineState {
  const options = moves(state);
  const start = Math.floor(random() * options.length);
  for (let offset = 0; offset < options.length; offset += 1) {
    try {
      return options[(start + offset) % options.length]!();
    } catch (error) {
      if (!(error instanceof Flip7RuleError)) throw error;
    }
  }
  throw new Error(`stuck in ${state.public.phase}`);
}

describe("card conservation", () => {
  it("keeps all 108 cards in the game through many random games", () => {
    const movedModifiers = { STEAL: 0, SWAP: 0 };
    for (let seed = 1; seed <= 60; seed += 1) {
      const next = pcg32(BigInt(seed), 7n);
      const random = () => next() / 0x1_0000_0000;
      let state = createGame(players, { targetScore: 200, brutalMode: seed % 2 === 0 }, random);
      for (let turn = 0; turn < 600 && state.public.phase !== "GAME_OVER"; turn += 1) {
        const before = state.public.lastAction?.seq;
        state = step(state, random);
        const { lastAction, events } = state.public;
        if (lastAction && lastAction.seq !== before && (lastAction.kind === "STEAL" || lastAction.kind === "SWAP")) {
          const moved = events!.at(-1)!.moves.some((move) => move.card.kind === "MODIFIER" && move.from !== "deck" && move.to !== "discard");
          if (moved) movedModifiers[lastAction.kind] += 1;
        }
        for (const player of state.public.players) {
          expect(player.numberCards.every((card) => card.kind === "NUMBER")).toBe(true);
          expect(player.modifiers.every((card) => card.kind === "MODIFIER")).toBe(true);
        }
        const ids = cardsInGame(state);
        expect(ids.length, `seed ${seed}, turn ${turn}, ${state.public.lastAction?.kind}`).toBe(108);
        expect(new Set(ids).size).toBe(108);
      }
    }
    // The random games really did move modifiers both ways.
    expect(movedModifiers.STEAL).toBeGreaterThan(0);
    expect(movedModifiers.SWAP).toBeGreaterThan(0);
  }, 30_000);
});
