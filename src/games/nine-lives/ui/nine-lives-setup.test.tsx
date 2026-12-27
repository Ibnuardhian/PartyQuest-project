import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";
import NineLivesSetup from "@/games/nine-lives/ui/nine-lives-setup";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

describe("Nine Lives landing page", () => {
  const html = renderToStaticMarkup(<NineLivesSetup />);

  it("shows the Nine Lives lockup once, in the hero, and the platform mark in the nav", () => {
    expect(html.match(/<img class="lp-logo" src="\/icons\/nine-lives\/logo.svg"[^>]*alt="Nine Lives"/g)).toHaveLength(1);
    expect(html).toContain('<img class="brand-mark" src="/icons/partyquest/icon.svg"');
    expect(html).toMatch(/<h1 class="lp-h1" id="lp-title">/);
  });

  it("orders the sections like the landing plan and gives every in-page link a target", () => {
    const order = ["lp-title", "main-online", "permainan", "aksi", "kartu", "cara-main", "lp-final-title"].map((id) => html.indexOf(`id="${id}"`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain(`id="${target}"`);
  });

  it("keeps MAIN ONLINE outside the phone menu", () => {
    const menu = html.slice(html.indexOf('id="lp-links"'), html.indexOf("</nav>"));
    expect(menu).not.toContain('href="#main-online"');
    expect(html).toContain('lp-play-link" href="#main-online"');
  });

  it("keeps the room form, the TV device link, and the special cards", () => {
    expect(html).toContain('id="nl-name"');
    expect(html).toContain('id="nl-create"');
    expect(html).toContain('id="nl-join"');
    expect(html).toContain(`href="${NINE_LIVES_TV_PATH}"`);
    for (const name of ["REVERSE", "SKIP", "SET KE 0", "SET KE 9", "CURI 9"]) expect(html).toContain(`>${name}</h3>`);
  });
});
