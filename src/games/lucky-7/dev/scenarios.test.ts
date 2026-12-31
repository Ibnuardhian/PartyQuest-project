import { describe, expect, it } from "vitest";
import { isDevError, playScenario, sessionView } from "@/dev/adapter-sandbox";
import { lucky7Scenarios } from "@/games/lucky-7/dev/scenarios";
import type { Lucky7EngineState } from "@/games/lucky-7/engine/engine";
import { lucky7Online } from "@/games/lucky-7/server/online";

const cards = ({ public: table, drawPile, discardPile }: Lucky7EngineState) => [
  ...drawPile,
  ...discardPile,
  ...table.players.flatMap((player) => [...player.numberCards, ...player.modifiers]),
  ...(table.pendingAction ? [table.pendingAction.card] : []),
  ...table.deferredQueue.map((item) => item.card),
];

const PHASES: Record<string, string> = {
  "Swap menunggu": "PENDING_TARGET_PLAYER",
  "Negative Modifier menunggu": "PENDING_TARGET_PLAYER",
  "Bonus Lucky 7 (Brutal)": "PENDING_BRUTAL_LUCKY7_CHOICE",
  "12 pemain, baris penuh": "DRAWING",
  "Hampir BUST (HIT berikutnya)": "DRAWING",
};

describe("Lucky 7 dev scenarios", () => {
  it.each([2, 5, 12])("every scenario is a valid 108-card state for the viewer (%i players)", (players) => {
    for (const scenario of lucky7Scenarios) {
      // Repeated: the deck and the seats are shuffled, and no shuffle may break a scenario.
      for (let round = 0; round < 25; round += 1) {
        const built = playScenario(lucky7Online, players, { targetScore: 200, brutalMode: false }, scenario);
        if (isDevError(built)) throw new Error(`${scenario.name}: ${built.message}`);
        const state = built.sandbox.secretState as Lucky7EngineState;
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
