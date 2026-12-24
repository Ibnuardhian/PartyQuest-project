import { afterEach, describe, expect, it, vi } from "vitest";
import { clearRoomOpenerState, selectFirstPlayer } from "@/games/undercover/first-player";

const ids = ["a", "b", "c", "d", "e"];
let games = 0;

/** One opener for a new game of `roomId`. */
const open = (roomId: string, players: readonly string[] = ids, seed?: string) =>
  selectFirstPlayer({ roomId, gameId: `g${(games += 1)}`, roundNumber: 1, activePlayerIds: players, seed }).firstPlayerId;

afterEach(() => {
  vi.useRealTimers();
  for (const room of ["r", "s", "seed-1", "seed-2"]) clearRoomOpenerState(room);
});

describe("selectFirstPlayer", () => {
  it("is reproducible with the same seed on the same bag", () => {
    const run = (roomId: string) => ["x", "y", "z"].map((seed) => open(roomId, ids, seed));
    expect(run("seed-1")).toEqual(run("seed-2"));
  });

  it("returns only the opener, never an order for the others", () => {
    const result = selectFirstPlayer({ roomId: "r", gameId: "g", roundNumber: 2, activePlayerIds: ids });
    expect(Object.keys(result).sort()).toEqual(["firstPlayerId", "remainingPoolCount", "roomId", "roundNumber", "seedUsed"]);
    expect(result).toMatchObject({ roomId: "r", roundNumber: 2, remainingPoolCount: 4, seedUsed: null });
  });

  it("gives everyone one opening per cycle across games, never twice in a row", () => {
    const openers = Array.from({ length: ids.length * 200 }, () => open("r"));
    for (let at = 0; at < openers.length; at += ids.length) expect(openers.slice(at, at + ids.length).sort()).toEqual(ids);
    expect(openers.some((id, index) => id === openers[index - 1])).toBe(false);
  });

  it("answers the same game round again without using up another turn", () => {
    const ask = () => selectFirstPlayer({ roomId: "r", gameId: "g", roundNumber: 1, activePlayerIds: ids });
    const first = ask();
    expect(ask()).toEqual(first);
  });

  it("adds a newcomer without refilling those who already opened, and skips the eliminated", () => {
    const first = [open("r", ["a", "b", "c"]), open("r", ["a", "b", "c"])];
    const rest = [open("r", ["a", "b", "c", "d"]), open("r", ["a", "b", "c", "d"])];
    expect([...first, ...rest].sort()).toEqual(["a", "b", "c", "d"]);

    const opened = open("s", ["a", "b", "c", "d"]);
    const out = ["a", "b", "c", "d"].find((id) => id !== opened)!;
    const survivors = ["a", "b", "c", "d"].filter((id) => id !== out);
    const during = Array.from({ length: 5 }, () => open("s", survivors));
    expect(during).not.toContain(out);
    // Their missed turn comes first once they are back.
    expect(open("s", ["a", "b", "c", "d"])).toBe(out);
  });

  it("handles zero, one, and duplicated ids", () => {
    expect(() => open("r", [])).toThrow();
    expect(open("r", ["solo"])).toBe("solo");
    expect(selectFirstPlayer({ roomId: "r", gameId: "dup", roundNumber: 1, activePlayerIds: ["a", "a", "b"] }).remainingPoolCount).toBe(1);
  });

  it("forgets a room when cleared or idle past the room expiry", () => {
    const remaining = () => selectFirstPlayer({ roomId: "r", gameId: `g${(games += 1)}`, roundNumber: 1, activePlayerIds: ids }).remainingPoolCount;
    expect([remaining(), remaining()]).toEqual([4, 3]);
    clearRoomOpenerState("r");
    expect(remaining()).toBe(4);
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 13 * 60 * 60_000);
    expect(remaining()).toBe(4);
  });
});
