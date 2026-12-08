import { describe, expect, it } from "vitest";
import { createAdapterSandbox, isDevError, isFinished, runBots, skipTime, stepBots } from "@/dev/adapter-sandbox";
import { nineLivesBots } from "@/games/nine-lives/dev/bots";
import { describeNineLives } from "@/games/nine-lives/dev/score-log";
import { nineLivesOnline } from "@/games/nine-lives/server/online";

describe("Nine Lives autoplay (bots take every seat, the viewer included)", () => {
  it.each([[2, 0], [3, 0], [5, 180], [8, 0], [8, 60]])("plays a whole game through without ever stalling on a seat (%i players, %i s clock)", (players, playerSeconds) => {
    const created = createAdapterSandbox(nineLivesOnline, players, { playerSeconds });
    if (isDevError(created)) throw new Error(created.message);
    let sandbox = created;
    let stalled = 0;
    for (let step = 0; step < 3000 && !isFinished(sandbox); step += 1) {
      const next = stepBots(sandbox, nineLivesBots, null);
      stalled = next.version === sandbox.version ? stalled + 1 : 0;
      expect(stalled).toBeLessThan(3);
      expect(() => describeNineLives(sandbox.publicState, next.publicState, Date.now() + next.clockOffset)).not.toThrow();
      sandbox = next;
    }
    expect(isFinished(sandbox)).toBe(true);
  });
});

describe("manual seat", () => {
  // Seats are random every game, so the viewer may sit behind a bot that busts first: let the bust pause run out.
  it("leaves the viewed seat alone and waits for it", () => {
    const created = createAdapterSandbox(nineLivesOnline, 4, { playerSeconds: 0 });
    if (isDevError(created)) throw new Error(created.message);
    const viewer = created.members[0]!.userId;
    let sandbox = created;
    for (let step = 0; step < 50; step += 1) {
      const turn = (sandbox.publicState as unknown as { players: Array<{ id: string }>; currentTurnIndex: number; phase: string });
      const next = runBots(sandbox, nineLivesBots, viewer);
      if (turn.phase === "PLAYING" && turn.players[turn.currentTurnIndex]!.id === viewer) { expect(next.version).toBe(sandbox.version); return; }
      sandbox = next.version === sandbox.version ? skipTime(sandbox, 10) : next;
    }
    throw new Error("the viewed seat never got a turn");
  });
});
