import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import UndercoverSetup from "@/games/undercover/ui/undercover-setup";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

describe("Undercover landing page", () => {
  const html = renderToStaticMarkup(<UndercoverSetup />);

  it("shows the Undercover lockup once, in the hero, and the platform mark in the nav", () => {
    expect(html.match(/<img class="lp-logo" src="\/icons\/undercover\/logo-dark.svg"[^>]*alt="Undercover"/g)).toHaveLength(1);
    expect(html).toContain('<img class="brand-mark" src="/icons/partyquest/icon.svg"');
    expect(html).toMatch(/<h1 class="lp-h1" id="lp-title">/);
  });

  it("orders the sections like the landing plan and gives every in-page link a target", () => {
    const order = ["lp-title", "main-online", "permainan", "voting", "peran", "cara-main", "lp-final-title"].map((id) => html.indexOf(`id="${id}"`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain(`id="${target}"`);
  });

  it("keeps MAIN outside the phone menu", () => {
    const menu = html.slice(html.indexOf('id="lp-links"'), html.indexOf("</nav>"));
    expect(menu).not.toContain('href="#main-online"');
    expect(html).toContain('lp-play-link" href="#main-online">MAIN</a>');
    expect(html).not.toContain("MAIN ONLINE");
  });

  it("opens on the Pass-and-Play form, with the Online Room one tab away", () => {
    for (const id of ["uc-mode-local", "uc-mode-online", "player-names", "category", "undercover-count"]) expect(html).toContain(`id="${id}"`);
    expect(html).toContain("Tambahkan Mr. White");
    expect(html).toContain("Tanpa kata; menang jika menebak kata Civilian.");
    expect(html).toContain('rows="3"');
    expect(html).toContain("Mulai permainan");
    // The online form (and its guest session) only mounts once that tab is chosen.
    expect(html).not.toContain('id="uc-online-name"');
  });

  it("shows one card per role", () => {
    for (const name of ["Civilian", "Undercover", "Mr. White"]) expect(html).toContain(`<b>${name}</b><small>Ketuk untuk membaca</small>`);
  });
});
