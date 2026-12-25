import { describe, expect, it } from "vitest";
import { createAdapterSandbox, isDevError, isFinished, runBots, sessionView } from "@/dev/adapter-sandbox";
import { flip7Bots } from "@/games/flip-7-vengeance/dev/bots";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";
import type { Flip7PublicState } from "@/games/flip-7-vengeance/contract";

// Low target score so a full game (including Sudden Death, if it happens to occur) finishes within the step budget.
const SETTINGS = { targetScore: 150, brutalMode: false };

describe("Flip 7: Vengeance autoplay (bots take every seat, the viewer included)", () => {
  it.each([
    [2, false],
    [3, false],
    [5, false],
    [8, false],
    [12, false],
    [12, true],
    [5, true],
  ])("plays a whole game through without ever stalling on a seat (%i players, brutalMode=%s)", (players, brutalMode) => {
    const created = createAdapterSandbox(flip7VengeanceOnline, players, { targetScore: 150, brutalMode });
    if (isDevError(created)) throw new Error(created.message);
    let sandbox = created;
    let stalled = 0;
    for (let step = 0; step < 3000 && !isFinished(sandbox); step += 1) {
      const next = runBots(sandbox, flip7Bots, null);
      stalled = next.version === sandbox.version ? stalled + 1 : 0;
      expect(stalled).toBeLessThan(3);
      sandbox = next;
    }
    expect(isFinished(sandbox)).toBe(true);
    const pub = sandbox.publicState as unknown as Flip7PublicState;
    expect(pub.phase).toBe("GAME_OVER");
    expect(pub.winnerId).not.toBeNull();
  });
});

// Sudden Death ([F2]) already has dedicated engine-level coverage in
// `src/games/flip-7-vengeance/engine/engine-actions.test.ts` ("Sudden Death ([F2])" describe block, plus the
// "narrows Sudden Death to only the originally tied contenders..." test): both drive `createGame`/`hit`/`stay`/
// `startNextRound` directly to force an exact tie at target score and verify the decider round and contender
// narrowing. Forcing a tie reliably through bot play alone (rather than direct engine calls) isn't practical within
// a bounded autoplay run, so this file does not duplicate that coverage.

describe("manual seat", () => {
  it("leaves the viewed seat alone and waits for it (no auto-skip yet, per docs/README.md Fase 2.2 known limitation)", () => {
    const created = createAdapterSandbox(flip7VengeanceOnline, 4, SETTINGS);
    if (isDevError(created)) throw new Error(created.message);
    const viewer = created.members[0]!.userId;
    let sandbox = created;
    for (let step = 0; step < 200; step += 1) {
      if (isFinished(sandbox)) throw new Error("the game finished without the viewer ever needing to act");
      const pub = sandbox.publicState as unknown as Flip7PublicState;
      const isViewersTurn =
        pub.phase === "DRAWING"
          ? pub.players[pub.currentPlayerIndex]?.id === viewer
          : pub.pendingAction?.actorId === viewer || pub.pendingBrutalFlip7?.playerId === viewer;
      const next = runBots(sandbox, flip7Bots, viewer);
      if (isViewersTurn) {
        // Flip 7's usesPresence auto-skip needs a stale heartbeat, which the dev sandbox never simulates
        // (adapter-sandbox.ts's advance() always marks every member seen `now`), so the step must simply wait for
        // the viewer here, never crash or force a move.
        expect(next.version).toBe(sandbox.version);
        return;
      }
      // Outside of the offline-skip above, a non-viewer step is always a bot move.
      sandbox = next;
    }
    throw new Error("the viewed seat never got a turn");
  });
});

describe("reconnect", () => {
  it("a pending choice survives a reconnect: every member's view() agrees on who must act, not just the one who was watching", () => {
    const created = createAdapterSandbox(flip7VengeanceOnline, 4, SETTINGS);
    if (isDevError(created)) throw new Error(created.message);
    let sandbox = created;
    let hasPending = false;
    for (let step = 0; step < 200 && !hasPending; step += 1) {
      if (isFinished(sandbox)) throw new Error("the game finished before any pending choice occurred");
      sandbox = runBots(sandbox, flip7Bots, null);
      const pub = sandbox.publicState as unknown as Flip7PublicState;
      hasPending = pub.pendingAction !== null || pub.pendingBrutalFlip7 !== null;
    }
    expect(hasPending).toBe(true);

    const actorId =
      (sandbox.publicState as unknown as Flip7PublicState).pendingAction?.actorId ??
      (sandbox.publicState as unknown as Flip7PublicState).pendingBrutalFlip7?.playerId;
    expect(actorId).toBeTruthy();
    const bystanderId = sandbox.members.find((member) => member.userId !== actorId)!.userId;

    // Fetching the view is what a reconnecting phone does (GET /api/sessions/<id>/view, same as the first load);
    // nothing in the stored session is scoped to a particular viewer, so two different members "reconnecting" at
    // the same stateVersion must see the identical pending choice, not a stale or per-viewer copy of it.
    const actorView = sessionView(sandbox, actorId!);
    const bystanderView = sessionView(sandbox, bystanderId);
    if ("error" in actorView || "error" in bystanderView) throw new Error("view() failed for a seated member");
    const actorPublic = actorView.data.public as Flip7PublicState;
    const bystanderPublic = bystanderView.data.public as Flip7PublicState;
    expect(bystanderPublic.pendingAction).toEqual(actorPublic.pendingAction);
    expect(bystanderPublic.pendingBrutalFlip7).toEqual(actorPublic.pendingBrutalFlip7);
    expect(actorView.data.meId).toBe(actorId);
    expect(bystanderView.data.meId).toBe(bystanderId);

    // Re-fetching for the same member again (the actual "reconnect", no state change in between) must be stable
    // (serverNow legitimately ticks between calls, so compare everything else instead of the whole payload).
    const refetched = sessionView(sandbox, actorId!);
    if ("error" in refetched) throw new Error("view() failed on the repeated fetch");
    expect({ ...refetched.data, serverNow: null }).toEqual({ ...actorView.data, serverNow: null });
  });
});
