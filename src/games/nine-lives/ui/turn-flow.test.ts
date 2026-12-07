import { describe, expect, it } from "vitest";
import type { Card, NineLivesPublicState } from "@/games/nine-lives/contract";
import { CARD_VARIANTS } from "@/games/nine-lives/deck";
import { createNineLivesGame } from "@/games/nine-lives/engine/engine";
import { flowPlayers, turnRoleIds } from "@/games/nine-lives/ui/turn-flow";

const four = [{ id: "p1", name: "Ayu" }, { id: "p2", name: "Budi" }, { id: "p3", name: "Citra" }, { id: "p4", name: "Dimas" }];
const skipCard = (): Card => { const variant = CARD_VARIANTS.find((item) => item.effect === "SKIP")!; return { ...variant, id: "card_01", variantNo: variant.no } as Card; };
const base = (): NineLivesPublicState => createNineLivesGame(four, { playerSeconds: 0 }, { now: 1_000 }).public;

describe("turn flow after a Skip", () => {
  // Ayu skipped Budi, so it is Citra's turn; Budi played nothing.
  const afterSkip = (): NineLivesPublicState => ({ ...base(), currentTurnIndex: 2, lastPlayedByPlayerId: "p1", topDiscardCard: skipCard(), discardPileCount: 1, lastEffect: { seq: 1, kind: "SKIP", byPlayerId: "p1", skippedPlayerId: "p2", direction: 1 } });

  it("gives the last-played role to who played, and marks the skipped player", () => {
    expect(turnRoleIds(afterSkip())).toEqual({ turnId: "p3", nextId: "p4", lastId: "p1", skippedId: "p2" });
  });

  it("shows the real last player beside the total, not the skipped seat", () => {
    const flow = flowPlayers(afterSkip());
    expect(flow.prev.id).toBe("p1");
    expect(flow.prevIsLast).toBe(true);
    expect(flow.next.id).toBe("p4");
  });

  it("falls back to the seat before at the start of the game", () => {
    const flow = flowPlayers(base());
    expect(flow.prevIsLast).toBe(false);
    expect(flow.prev.id).toBe("p4");
  });

  it("does not mark a skipped player once a later card was played", () => {
    const later = { ...afterSkip(), lastPlayedByPlayerId: "p3", currentTurnIndex: 3 };
    expect(turnRoleIds(later).skippedId).toBeNull();
  });
});
