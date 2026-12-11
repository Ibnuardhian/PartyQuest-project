import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FakeTap } from "@/games/werewolf/ui/fake-tap";

describe("FakeTap", () => {
  it("shows two randomly sampled activity choices for three players", () => {
    const html = renderToStaticMarkup(<FakeTap playerCount={3} playerIndex={0} nightNumber={1} />);
    expect(html).toContain("Ingin melakukan apa malam ini?");
    expect((html.match(/class="ww-target"/g) ?? []).length).toBe(2);
    expect(html).toContain("1. ");
    expect(html).toContain("2. ");
  });

  it("uses the role-action target grid and compact styling for five to eight choices", () => {
    for (const playerCount of [6, 8]) {
      const html = renderToStaticMarkup(<FakeTap playerCount={playerCount} playerIndex={0} nightNumber={1} />);
      expect(html).toContain('class="ww-targets is-staggered is-compact"');
      expect((html.match(/class="ww-target"/g) ?? []).length).toBe(playerCount === 6 ? 5 : 8);
      expect(html).toContain('style="--i:0"');
    }
  });
});
