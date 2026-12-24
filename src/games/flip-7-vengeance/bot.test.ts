import { describe, expect, it } from "vitest";
import { playBotTurn } from "@/games/flip-7-vengeance/bot";
import { createGame, startNextRound, type Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { actorOf, botTurnAt, serverTurnAt } from "@/games/flip-7-vengeance/motion";
import { pcg32 } from "@/games/flip-7-vengeance/pcg";

const seats = ["a", "b", "c", "d"].map((id) => ({ id, name: id }));
const asBots = (state: Flip7EngineState): Flip7EngineState => ({ ...state, public: { ...state.public, players: state.public.players.map((player) => ({ ...player, bot: true as const })) } });

describe("playBotTurn", () => {
  it("leaves a human's turn alone", () => {
    const state = createGame(seats);
    expect(playBotTurn(state)).toBeNull();
  });

  it("is scheduled for a bot only, never for a person", () => {
    const state = createGame(seats);
    expect(botTurnAt(state.public)).toBeNull();
    const bots = asBots(state);
    expect(serverTurnAt(bots.public)).toBe(botTurnAt(bots.public));
    expect(botTurnAt(bots.public)).not.toBeNull();
  });

  it("finishes whole games on its own, in both modes, without ever stalling", () => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const next = pcg32(BigInt(seed), 3n);
      const random = () => next() / 0x1_0000_0000;
      let state = asBots(createGame(seats, { targetScore: 150, brutalMode: seed % 2 === 0 }, random));
      let turns = 0;
      while (state.public.phase !== "GAME_OVER" && turns < 3000) {
        turns += 1;
        if (state.public.phase === "ROUND_OVER") { state = startNextRound(state); continue; }
        const played = playBotTurn(state);
        expect(played, `seed ${seed}: stuck in ${state.public.phase} for ${actorOf(state.public)?.id}`).not.toBeNull();
        state = played!;
      }
      expect(state.public.phase, `seed ${seed}`).toBe("GAME_OVER");
    }
  }, 60_000);
});

describe("what the bot knows", () => {
  it("decides HIT or STAY the same way whatever order the hidden draw pile is in", () => {
    let compared = 0;
    for (let seed = 1; seed <= 20; seed += 1) {
      const next = pcg32(BigInt(seed), 5n);
      let state = asBots(createGame(seats, undefined, () => next() / 0x1_0000_0000));
      for (let turn = 0; turn < 200 && state.public.phase !== "GAME_OVER"; turn += 1) {
        if (state.public.phase === "ROUND_OVER") { state = startNextRound(state); continue; }
        if (state.public.phase === "DRAWING") {
          const id = actorOf(state.public)!.id;
          // A STAY is the only drawing-phase move that takes no card.
          const stayed = (from: Flip7EngineState) => playBotTurn(from)!.drawPile.length === from.drawPile.length;
          expect(stayed({ ...state, drawPile: [...state.drawPile].reverse() })).toBe(stayed(state));
          compared += 1;
          expect(id).toBeTruthy();
        }
        state = playBotTurn(state)!;
      }
    }
    expect(compared).toBeGreaterThan(100);
  });
});
