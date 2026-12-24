import { describe, expect, it } from "vitest";
import { BOT_THINK_MS, botTurnAt, playBotTurn } from "@/games/nine-lives/bot";
import type { NineLivesState } from "@/games/nine-lives/contract";
import { advanceNineLives, countAllCards, createNineLivesGame } from "@/games/nine-lives/engine/engine";

const seats = ["a", "b", "c", "d"].map((id) => ({ id, name: id, color: null }));
const asBots = (state: NineLivesState): NineLivesState => ({ ...state, public: { ...state.public, players: state.public.players.map((player) => ({ ...player, bot: true as const })) } });
const game = (playerSeconds: number) => createNineLivesGame(seats, { playerSeconds }, { now: 1_000_000 });

describe("Nine Lives bot", () => {
  it("is scheduled for bots only", () => {
    const state = game(0);
    expect(botTurnAt(state.public)).toBeNull();
    expect(playBotTurn(state, 2_000_000)).toBeNull();
    expect(botTurnAt(asBots(state).public)).toBe(1_000_000 + BOT_THINK_MS);
  });

  it("finishes whole games on its own, timed and untimed, without stalling or losing a card", () => {
    for (let run = 0; run < 60; run += 1) {
      let state = asBots(game(run % 2 === 0 ? 0 : 180));
      const cards = countAllCards(state);
      let now = 1_000_000;
      let turns = 0;
      while (state.public.phase !== "GAME_OVER" && turns < 2000) {
        turns += 1;
        const at = botTurnAt(state.public);
        now = Math.max(now, at ?? Date.parse(state.public.phaseDeadlineAt!));
        const next = at === null ? advanceNineLives(state, { now }) : playBotTurn(state, now);
        expect(next, `run ${run}: stuck in ${state.public.phase}`).not.toBeNull();
        state = next!;
        expect(countAllCards(state)).toBe(cards);
      }
      expect(state.public.phase, `run ${run}`).toBe("GAME_OVER");
    }
  }, 60_000);
});
