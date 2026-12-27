import { describe, expect, it } from "vitest";
import { countsAsReady } from "./lobby-ready";

describe("countsAsReady", () => {
  it("counts the host without a press and everyone else only after one", () => {
    expect(countsAsReady({ user_id: "host", is_ready: false }, "host")).toBe(true);
    expect(countsAsReady({ user_id: "guest", is_ready: false }, "host")).toBe(false);
    expect(countsAsReady({ user_id: "guest", is_ready: true }, "host")).toBe(true);
  });
});
