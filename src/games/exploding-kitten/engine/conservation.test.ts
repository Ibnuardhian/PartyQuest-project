import { describe, expect, it } from "vitest";
import { PROFILE_IDS } from "../cards";
import { PROFILES, shuffle, type RandomInt } from "../rules";
import {
  answerDuel, charmChoices, createGame, currentPlayerId, defuse, drawCard, giveCard, giveUp, placeCharms, placeHeld, playCard, reinsertBomb,
  reorderTop, resolvePlay, type GameState,
} from "./engine";
import { allCards, seeded } from "./testing";

/** One random legal action, preferring cards over drawing so every effect gets exercised. */
function step(state: GameState, random: RandomInt): GameState {
  const { phase, pending, danger } = state.public;
  const pick = <T>(items: readonly T[]) => items[random(items.length)]!;
  const actor = currentPlayerId(state);
  switch (phase) {
    case "pending":
      return resolvePlay(state, random);
    case "favor":
      return giveCard(state, pending!.targetId!, pick(state.secret.hands[pending!.targetId!]!).id);
    case "alter":
      return reorderTop(state, actor, shuffle(state.secret.peek!.cards.map((card) => card.id), random));
    case "heck":
      return placeHeld(state, actor, pick(["keep", "top"] as const));
    case "duel-place":
      return placeCharms(state, actor, pick(["gold-charm", "burnt-charm"] as const));
    case "duel-swap":
      return answerDuel(state, pending!.targetId!, random(2) === 0);
    case "defuse": {
      const options = state.secret.hands[danger!.playerId]!.filter((card) => card.type === "defuse" || card.type === "gold-charm");
      return random(5) === 0 ? giveUp(state, danger!.playerId) : defuse(state, danger!.playerId, pick(options).id);
    }
    case "reinsert":
      return reinsertBomb(state, danger!.playerId, random(state.public.drawPileCount + 1));
    default: {
      const targetId = pick(state.public.players.filter((player) => player.alive && player.id !== actor)).id;
      for (const card of shuffle(state.secret.hands[actor]!, random)) {
        if (random(3) === 0) break;
        const as = card.type === "gold-charm" ? pick(charmChoices(state.public.profile)) : undefined;
        for (const options of [{ as }, { as, targetId }]) {
          try {
            return playCard(state, actor, card.id, options);
          } catch {
            // Not playable this way; try the next one.
          }
        }
      }
      return drawCard(state, actor);
    }
  }
}

describe("random playouts", () => {
  for (const profile of PROFILE_IDS) {
    for (let count = PROFILES[profile].minPlayers; count <= PROFILES[profile].maxPlayers; count += 1) {
      it(`${profile} with ${count} players keeps every card and finishes`, () => {
        for (let seed = 1; seed <= 20; seed += 1) {
          const random = seeded(seed * 100 + count);
          let state = createGame(profile, Array.from({ length: count }, (_, index) => `p${index}`), random);
          const expected = allCards(state).map((card) => card.id).sort();
          for (let moves = 0; state.public.phase !== "game-over"; moves += 1) {
            expect(moves).toBeLessThan(2000);
            state = step(state, random);
            expect(allCards(state).map((card) => card.id).sort()).toEqual(expected);
          }
          expect(state.public.players.filter((player) => player.alive).map((player) => player.id)).toEqual([state.public.winnerId]);
        }
      });
    }
  }
});
