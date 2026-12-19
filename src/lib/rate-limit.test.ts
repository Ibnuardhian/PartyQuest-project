import { describe, expect, it } from "vitest";
import { clientIpFromHeaders, RateLimiter } from "@/lib/rate-limit";

describe("RateLimiter", () => {
  it("allows up to the limit per window, per key", () => {
    const limiter = new RateLimiter(3, 60_000);
    const start = 1_000_000;
    expect([0, 1, 2, 3].map((offset) => limiter.allow("room-a", start + offset))).toEqual([true, true, true, false]);
    expect(limiter.allow("room-b", start + 4)).toBe(true);
  });

  it("frees capacity as the window slides", () => {
    const limiter = new RateLimiter(2, 1_000);
    expect(limiter.allow("k", 0)).toBe(true);
    expect(limiter.allow("k", 10)).toBe(true);
    expect(limiter.allow("k", 500)).toBe(false);
    expect(limiter.allow("k", 1_001)).toBe(true);
  });
});

describe("clientIpFromHeaders", () => {
  it("trusts X-Real-IP over X-Forwarded-For when both are present", () => {
    const headers = new Headers({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" });
    expect(clientIpFromHeaders(headers)).toBe("203.0.113.9");
  });

  it("ignores a forged leading X-Forwarded-For entry and keys on the last (proxy-appended) one", () => {
    const trusted = clientIpFromHeaders(new Headers({ "x-forwarded-for": "203.0.113.9" }));
    const spoofed = clientIpFromHeaders(new Headers({ "x-forwarded-for": "9.9.9.9, 1.1.1.1, 203.0.113.9" }));
    expect(spoofed).toBe(trusted);
    expect(spoofed).not.toBe("9.9.9.9");
  });

  it("falls back to \"local\" with neither header", () => {
    expect(clientIpFromHeaders(new Headers())).toBe("local");
  });
});
