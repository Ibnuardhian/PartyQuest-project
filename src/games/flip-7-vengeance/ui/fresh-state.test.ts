import { describe, expect, it } from "vitest";
import { isOlderTvSession } from "@/games/flip-7-vengeance/ui/fresh-state";

describe("isOlderTvSession", () => {
  it("is false when there is no current session yet (first load)", () => {
    expect(isOlderTvSession({ sessionId: "a", stateVersion: 1 }, null)).toBe(false);
  });

  it("is false when the room went back to a lobby (next session is null)", () => {
    expect(isOlderTvSession(null, { sessionId: "a", stateVersion: 9 })).toBe(false);
  });

  it("is true for an out-of-order response within the same session", () => {
    expect(isOlderTvSession({ sessionId: "a", stateVersion: 2 }, { sessionId: "a", stateVersion: 5 })).toBe(true);
  });

  it("is false for a newer response within the same session", () => {
    expect(isOlderTvSession({ sessionId: "a", stateVersion: 6 }, { sessionId: "a", stateVersion: 5 })).toBe(false);
  });

  it("is false for a rematch's new session even though its stateVersion resets low", () => {
    expect(isOlderTvSession({ sessionId: "b", stateVersion: 1 }, { sessionId: "a", stateVersion: 40 })).toBe(false);
  });
});
