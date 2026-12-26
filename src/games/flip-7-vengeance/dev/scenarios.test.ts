import { describe, expect, it } from "vitest";
import { isDevError, playScenario, sessionView } from "@/dev/adapter-sandbox";
import { flip7Scenarios } from "@/games/flip-7-vengeance/dev/scenarios";
import type { Flip7EngineState } from "@/games/flip-7-vengeance/engine/engine";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";

const cards = ({ public: table, drawPile, discardPile }: Flip7EngineState) => [
  ...drawPile,
  ...discardPile,
  ...table.players.flatMap((player) => [...player.numberCards, ...player.modifiers]),
  ...(table.pendingAction ? [table.pendingAction.card] : []),
  ...table.deferredQueue.map((item) => item.card),
];

const PHASES: Record<string, string> = {
  "Swap menunggu": "PENDING_TARGET_PLAYER",
  "Negative Modifier menunggu": "PENDING_TARGET_PLAYER",
  "Bonus Flip 7 (Brutal)": "PENDING_BRUTAL_FLIP7_CHOICE",
  "12 pemain, baris penuh": "DRAWING",
  "Hampir BUST (HIT berikutnya)": "DRAWING",
};

describe("Flip 7: Vengeance dev scenarios", () => {
  it.each([2, 5, 12])("every scenario is a valid 108-card state for the viewer (%i players)", (players) => {
    for (const scenario of flip7Scenarios) {
      // Repeated: the deck and the seats are shuffled, and no shuffle may break a scenario.
      for (let round = 0; round < 25; round += 1) {
        const built = playScenario(flip7VengeanceOnline, players, { targetScore: 200, brutalMode: false }, scenario);
        if (isDevError(built)) throw new Error(`${scenario.name}: ${built.message}`);
        const state = built.sandbox.secretState as Flip7EngineState;
        expect(new Set(cards(state).map((card) => card.id)).size, scenario.name).toBe(108);
        expect(cards(state).length, scenario.name).toBe(108);
        expect("data" in sessionView(built.sandbox, built.viewerId), scenario.name).toBe(true);
        expect(state.public.players[state.public.currentPlayerIndex]!.id, scenario.name).toBe(built.viewerId);
        if (PHASES[scenario.name]) expect(state.public.phase, scenario.name).toBe(PHASES[scenario.name]);
        else expect(state.public.pendingAction?.actorId, scenario.name).toBe(built.viewerId);
      }
    }
  });
});
