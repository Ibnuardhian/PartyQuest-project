import { describe, expect, it } from "vitest";
import { createAdapterSandbox, isDevError, isFinished, stepBots, type AdapterSandbox } from "@/dev/adapter-sandbox";
import type { Card, NineLivesPublicState } from "@/games/nine-lives/contract";
import { buildDeck } from "@/games/nine-lives/deck";
import { countAllCards } from "@/games/nine-lives/engine/engine";
import { botStyleOf, chooseCard, nineLivesBots } from "@/games/nine-lives/dev/bots";
import { nineLivesOnline, restoreState } from "@/games/nine-lives/server/online";

const deck = buildDeck();
const byLabel = (label: string, effect = "NONE") => deck.find((card) => card.label === label && card.effect === effect)!;

function sandboxOf(players: number): AdapterSandbox {
  const created = createAdapterSandbox(nineLivesOnline, players, { playerSeconds: 180 });
  if (isDevError(created)) throw new Error(created.message);
  return created;
}

describe("Nine Lives dev bots", () => {
  it("mixes the three styles by seat", () => {
    expect([0, 1, 2, 3].map(botStyleOf)).toEqual(["aman", "nekat", "peledak", "aman"]);
  });

  it("picks cards by style: aman stays safe, peledak pushes the total up", () => {
    const hand: Card[] = [byLabel("-2"), byLabel("+3"), byLabel("+7")];
    expect(chooseCard(hand, 6, "aman", 1)?.label).toBe("-2");
    expect(chooseCard(hand, 6, "peledak", 1)?.label).toBe("+7");
    expect(hand).toContain(chooseCard(hand, 6, "nekat", 7));
    expect(chooseCard([], 0, "aman", 1)).toBeNull();
  });

  it("only moves the player whose turn it is, and leaves the viewer alone", () => {
    const sandbox = sandboxOf(3);
    const pub = sandbox.publicState as unknown as NineLivesPublicState;
    const turnId = pub.players[pub.currentTurnIndex]!.id;
    expect(nineLivesBots(sandbox, { exceptId: null }).map((move) => move.userId)).toEqual([turnId]);
    expect(nineLivesBots(sandbox, { exceptId: turnId })).toEqual([]);
  });

  it.each([2, 4, 8])("plays a whole %i-player game through the real adapter without losing a card", (players) => {
    let sandbox = sandboxOf(players);
    for (let step = 0; step < 600 && !isFinished(sandbox); step += 1) sandbox = stepBots(sandbox, nineLivesBots, null);
    expect(isFinished(sandbox)).toBe(true);
    const state = restoreState({ publicState: sandbox.publicState, secretState: sandbox.secretState, settings: sandbox.settings });
    expect(countAllCards(state)).toBe(91);
    expect(state.public.winnerIds.length).toBeGreaterThan(0);
  });
});
