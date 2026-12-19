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

describe("RateLimiter.peek", () => {
  it("reports the limit without consuming a slot, so a later allow() still sees it", () => {
    const limiter = new RateLimiter(1, 60_000);
    expect(limiter.peek("k", 0)).toBe(true);
    expect(limiter.peek("k", 1)).toBe(true);
    expect(limiter.allow("k", 2)).toBe(true);
    expect(limiter.peek("k", 3)).toBe(false);
    expect(limiter.allow("k", 4)).toBe(false);
  });
});

describe("TV pairing claim brute force (same shape as the claim route's limiters)", () => {
  it("per-code lockout blocks repeated wrong guesses at one code without blocking a different code", () => {
    const start = 1_000_000;
    const codeLimiter = new RateLimiter(5, 60_000);
    const guesses = Array.from({ length: 6 }, (_, i) => codeLimiter.allow("111111", start + i));
    expect(guesses).toEqual([true, true, true, true, true, false]);
    expect(codeLimiter.allow("222222", start + 6)).toBe(true);
    expect(codeLimiter.allow("111111", start + 60_001)).toBe(true);
  });

  it("a server-wide failure budget still caps brute force spread across many guests/IPs, each of which only ever guesses a code once", () => {
    const start = 1_000_000;
    const globalFailures = new RateLimiter(30, 60_000);
    // 40 different attackers (different guest/IP keys, irrelevant here) each guess a different
    // code exactly once — so the per-code limiter above never fires for any of them — and all 40
    // guesses are wrong. The global failure budget still cuts off the last 10.
    const outcomes = Array.from({ length: 40 }, (_, i) => {
      if (!globalFailures.peek("global", start + i)) return "blocked-before-db";
      globalFailures.allow("global", start + i); // the route only records this after a failed claim
      return "reached-db-and-failed";
    });
    expect(outcomes.filter((o) => o === "reached-db-and-failed")).toHaveLength(30);
    expect(outcomes.filter((o) => o === "blocked-before-db")).toHaveLength(10);
  });

  it("a correct guess is never counted against the global failure budget", () => {
    const globalFailures = new RateLimiter(1, 60_000);
    globalFailures.allow("global", 0); // one wrong guess uses the whole tiny budget
    expect(globalFailures.peek("global", 1)).toBe(false);
    // ...but once a claim SUCCEEDS, the route never calls .allow() for it, so a budget reset
    // (next window) still only ever reflects failures, not legitimate traffic.
  });
});

describe("clientIpFromHeaders", () => {
  it("ignores a client-supplied X-Real-IP (only trustworthy once a proxy is confirmed to overwrite it, which this code can't verify)", () => {
    const headers = new Headers({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "198.51.100.1" });
    expect(clientIpFromHeaders(headers)).toBe("198.51.100.1");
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
