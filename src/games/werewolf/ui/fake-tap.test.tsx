import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FakeTap } from "@/games/werewolf/ui/fake-tap";

describe("FakeTap", () => {
  it("shows two randomly sampled activity choices for three players", () => {
    const html = renderToStaticMarkup(<FakeTap playerCount={3} playerIndex={0} nightNumber={1} />);
    expect(html).toContain("Ingin melakukan apa malam ini?");
    expect((html.match(/class="ww-target"/g) ?? []).length).toBe(2);
  });

  it("uses the compact two-column menu for five to eight choices", () => {
    for (const playerCount of [6, 9]) {
      const html = renderToStaticMarkup(<FakeTap playerCount={playerCount} playerIndex={0} nightNumber={1} />);
      expect(html).toContain("ww-fake-options is-two-column");
      expect((html.match(/class="ww-target"/g) ?? []).length).toBe(Math.min(8, playerCount - 1));
    }
  });
});
