import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FakeTap } from "@/games/werewolf/ui/fake-tap";

describe("FakeTap", () => {
  it("shows two randomly sampled activity choices for three players", () => {
    const html = renderToStaticMarkup(<FakeTap />);
    expect(html).toContain("Ingin melakukan apa malam ini?");
    expect((html.match(/class="ww-target"/g) ?? []).length).toBe(4);
    expect(html).toContain("1. ");
    expect(html).toContain("2. ");
  });

  it("uses the compact 2-column target grid", () => {
      const html = renderToStaticMarkup(<FakeTap />);
      expect(html).toContain('class="ww-targets is-staggered is-compact"');
      expect((html.match(/class="ww-target"/g) ?? []).length).toBe(4);
      expect(html).toContain('style="--i:0"');
  });
});
