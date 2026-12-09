import { describe, expect, it } from "vitest";
import { isOlderSnapshot, isOlderTvSession } from "@/games/nine-lives/ui/fresh-state";

describe("out-of-order table states", () => {
  it("keeps the phone on the newest state it has seen", () => {
    expect(isOlderSnapshot({ stateVersion: 6 }, { stateVersion: 7 })).toBe(true);
    expect(isOlderSnapshot({ stateVersion: 7 }, { stateVersion: 7 })).toBe(false);
    expect(isOlderSnapshot({ stateVersion: 8 }, { stateVersion: 7 })).toBe(false);
    expect(isOlderSnapshot({ stateVersion: 0 }, null)).toBe(false);
  });

  it("keeps the TV on the newest state of a round, but always takes a new round", () => {
    expect(isOlderTvSession({ sessionId: "a", stateVersion: 3 }, { sessionId: "a", stateVersion: 5 })).toBe(true);
    expect(isOlderTvSession({ sessionId: "b", stateVersion: 0 }, { sessionId: "a", stateVersion: 5 })).toBe(false);
    expect(isOlderTvSession(null, { sessionId: "a", stateVersion: 5 })).toBe(false);
    expect(isOlderTvSession({ sessionId: "a", stateVersion: 1 }, null)).toBe(false);
  });
});
