import { describe, expect, it } from "vitest";
import { isDevError, playScenario, sessionView } from "@/dev/adapter-sandbox";
import { DEFAULT_SETTINGS } from "@/games/exploding-cat/contract";
import { explodingCatScenarios } from "@/games/exploding-cat/dev/scenarios";
import type { GameState } from "@/games/exploding-cat/engine/engine";
import { explodingCatOnline } from "@/games/exploding-cat/server/online";

const gameOf = (secretState: unknown) => (secretState as { game: GameState }).game;

function cards({ public: table, secret }: GameState) {
  return [
    ...secret.drawPile,
    ...Object.values(secret.hands).flat(),
    ...table.discardPile,
    ...table.playmat,
    ...(secret.stash ?? []),
    ...table.players.flatMap((player) => [...(player.bomb ? [player.bomb] : []), ...(player.kittens ?? []), ...(player.barking ? [player.barking] : []), ...(player.takeThat ? [player.takeThat.card] : [])]),
    ...secret.removed,
    ...(secret.fuse ?? []).map((item) => item.card),
    ...secret.duel,
    ...(secret.held ? [secret.held] : []),
    // A drawn Cat already lies in front of the player it eliminated.
    ...(table.danger?.source === "bomb" ? [table.danger.bomb, ...(table.danger.also ?? [])] : []),
  ];
}

const PHASES: Record<string, string> = { "Modal Alter terbuka": "alter", "Diminta Favor": "favor", "Pilih kartu curian": "pick", "Diserang, bisa Nope": "pending",
 "Jendela Nope (bisa Nope)": "pending", "Tarik bom, punya Defuse": "defuse", "Selipkan Exploding Cat": "reinsert", "Imploding: tarikan pertama": "reinsert", "Armageddon: atur kartu": "duel-place", "Armageddon: tukar atau tidak": "duel-swap", "Streaking: Garbage Collection": "garbage", "Barking: diserang Kitten": "defuse",
 "Zombie: pilih yang dihidupkan": "revive", "Zombie: Dig Deeper": "dig" };

describe("Exploding Cat dev scenarios", () => {
  it.each([2, 5, 10])("every scenario keeps the whole box and gives the viewer a valid view (%i players)", (players) => {
    for (const scenario of explodingCatScenarios) {
      // The box differs per edition and seat count, so each scenario is measured against its own fresh round.
      const fresh = playScenario(explodingCatOnline, players, DEFAULT_SETTINGS, { ...scenario, build: (sandbox) => ({ sandbox, viewerId: "" }) });
      if (isDevError(fresh)) throw new Error(fresh.message);
      const total = cards(gameOf(fresh.sandbox.secretState)).length;
      // Repeated: the deal is random, and no deal may break a scenario.
      for (let round = 0; round < 25; round += 1) {
        const built = playScenario(explodingCatOnline, players, DEFAULT_SETTINGS, scenario);
        if (isDevError(built)) throw new Error(`${scenario.name}: ${built.message}`);
        const game = gameOf(built.sandbox.secretState);
        expect(cards(game).length, scenario.name).toBe(total);
        expect(new Set(cards(game).map((card) => card.id)).size, scenario.name).toBe(total);
        if (scenario.name === "Barking: diserang Kitten") expect(game.public.danger).toMatchObject({ playerId: built.viewerId, source: "barking" });
        expect("data" in sessionView(built.sandbox, built.viewerId), scenario.name).toBe(true);
        expect(game.public.phase, scenario.name).toBe(PHASES[scenario.name] ?? "turn");
        expect(built.sandbox.publicState.phase, scenario.name).toBe(game.public.phase);
      }
    }
  }, 30_000); // every scenario 25 times; can pass the 5 s default when the whole suite runs in parallel
});
