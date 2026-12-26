import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nameParts } from "./screen";

const css = readFileSync(new URL("./exploding-cat.css", import.meta.url), "utf8");

/** Every block of tokens of one theme: the light one, then the two dark ones. */
const blocks = [...css.matchAll(/\{[^{}]*--ek-bg:[^{}]*\}/g)].map((match) => Object.fromEntries([...match[0].matchAll(/--ek-([\w-]+): (#[0-9a-f]{6})/g)].map((token) => [token[1]!, token[2]!])));

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => (Math.max(luminance(a), luminance(b)) + 0.05) / (Math.min(luminance(a), luminance(b)) + 0.05);

describe("player colours", () => {
  it("are ten different colours that pass AA on every surface, in every theme block", () => {
    expect(blocks).toHaveLength(3);
    for (const tokens of blocks) {
      const colors = Array.from({ length: 10 }, (_, index) => tokens[`p${index + 1}`]!);
      expect(new Set(colors).size).toBe(10);
      for (const color of colors) {
        for (const surface of ["bg", "surface", "control", "soft"]) expect(contrast(color, tokens[surface]!), `${color} on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("finds the players of a sentence by place, never by searching for a name", () => {
    expect(nameParts((nameOf) => `${nameOf("a")} memainkan Skip ke ${nameOf("b")}.`)).toEqual(["", "a", " memainkan Skip ke ", "b", "."]);
  });
});
