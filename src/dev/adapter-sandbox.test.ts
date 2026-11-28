import { describe, expect, it } from "vitest";
import { undercoverOnline } from "@/games/undercover/server/online";
import { act, advanceTime, createAdapterSandbox, DEV_HOST_ID, devUserId, isDevError, isFinished, sessionView, skipTime, tvPayload } from "@/dev/adapter-sandbox";

const SETTINGS = { category: "makanan", undercoverCount: 1, mrWhiteEnabled: true };

function sandbox(players = 5) {
  const created = createAdapterSandbox(undercoverOnline, players, SETTINGS);
  if (isDevError(created)) throw new Error(created.message);
  return created;
}

describe("adapter sandbox (Undercover)", () => {
  it("deals a round for fake members and answers each viewer with their own view", () => {
    const box = sandbox();
    expect(box.members).toHaveLength(5);
    const host = sessionView(box, DEV_HOST_ID);
    const other = sessionView(box, devUserId(1));
    expect("data" in host && host.data.sessionId).toBe("dev");
    expect("data" in host && "data" in other && JSON.stringify(host.data.view) !== JSON.stringify(other.data.view)).toBe(true);
    expect("error" in sessionView(box, "nobody")).toBe(true);
  });

  it("applies intents like the actions route, rejecting bad ones and stale versions", () => {
    const box = sandbox();
    const bad = act(box, DEV_HOST_ID, { type: "cast-vote", targetPlayerId: devUserId(1) });
    expect(bad.error).toBeDefined();
    expect(act(box, DEV_HOST_ID, { type: "confirm-reveal" }, 99).error?.code).toBe("version_conflict");
    const good = act(box, DEV_HOST_ID, { type: "confirm-reveal" }, box.version);
    expect(good.error).toBeUndefined();
    expect(good.sandbox.version).toBe(box.version + 1);
  });

  it("fast-forwards the clock so time-based phases fire", () => {
    let box = sandbox();
    for (const member of box.members) box = act(box, member.userId, { type: "confirm-reveal" }).sandbox;
    expect(box.publicState.phase).toBe("clue");
    expect(advanceTime(box)).toBeDefined();
    const later = skipTime(box, 60 * 30);
    expect(later.publicState.phase).not.toBe("clue");
    expect(isFinished(later)).toBe(false);
  });

  it("offers TV data only for games with a public view", () => {
    expect(tvPayload(sandbox()).session).toBeNull();
  });

  it("reports an invalid setup instead of throwing", () => {
    expect(isDevError(createAdapterSandbox(undercoverOnline, 5, { nonsense: true }))).toBe(true);
  });
});

describe("bots", () => {
  it("play Undercover games through to the end (or into the known two-player stalemate)", async () => {
    const { undercoverBots } = await import("@/games/undercover/dev/bots");
    const { stepBots } = await import("@/dev/adapter-sandbox");
    let finished = 0;
    for (const players of [5, 5, 6, 8, 8, 12, 12]) {
      let box = sandbox(players);
      for (let index = 0; index < 250 && !isFinished(box); index += 1) box = stepBots(box, undercoverBots, null);
      if (isFinished(box)) { finished += 1; continue; }
      // A Civilian and Mr. White left alone can only vote for each other, and the rules have no way to end that
      // (found with this sandbox). Anything else that does not finish is a real bug.
      const alive = (box.publicState as unknown as { players: Array<{ alive: boolean }> }).players.filter((player) => player.alive).length;
      expect(alive, `${players} players got stuck`).toBe(2);
    }
    expect(finished).toBeGreaterThan(0);
  });
});
