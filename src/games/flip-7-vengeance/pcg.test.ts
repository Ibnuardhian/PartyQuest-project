import { describe, expect, it } from "vitest";
import { pcg32, secureRandom } from "@/games/flip-7-vengeance/pcg";

describe("pcg32", () => {
  it("matches the reference output for seed 42, stream 54", () => {
    const next = pcg32(42n, 54n);
    expect([next(), next(), next(), next(), next(), next()]).toEqual([0xa15c02b7, 0x7b47f409, 0xba1d3330, 0x83d2f293, 0xbfa4784b, 0xcbed606e]);
  });

  it("secureRandom stays in [0, 1) and differs between calls", () => {
    const first = Array.from({ length: 8 }, secureRandom());
    const second = Array.from({ length: 8 }, secureRandom());
    expect(first.every((value) => value >= 0 && value < 1)).toBe(true);
    expect(first).not.toEqual(second);
  });
});
