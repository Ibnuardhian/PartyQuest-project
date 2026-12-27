import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { WEREWOLF_ONUW_PATH, WEREWOLF_TV_PATH, WEREWOLF_VOICE_PILOT_PATH } from "@/games/werewolf/paths";
import WerewolfSetup from "@/games/werewolf/ui/werewolf-setup";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

describe("Werewolf landing page", () => {
  const html = renderToStaticMarkup(<WerewolfSetup />);

  it("shows the Werewolf lockup once, in the hero, and the platform mark in the nav", () => {
    expect(html.match(/<img class="lp-logo" src="\/icons\/werewolf\/logo-dark.svg"[^>]*alt="Werewolf"/g)).toHaveLength(1);
    expect(html).toContain('<img class="brand-mark" src="/icons/partyquest/icon.svg"');
    expect(html).toMatch(/<h1 class="lp-h1" id="lp-title">/);
  });

  it("orders the sections like the landing plan and gives every in-page link a target", () => {
    const order = ["lp-title", "main-online", "permainan", "narator", "role", "cara-main", "lp-final-title"].map((id) => html.indexOf(`id="${id}"`));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain(`id="${target}"`);
  });

  it("keeps the room form, TV, ONUW, and the role dialog", () => {
    expect(html).toContain('id="ww-name"');
    expect(html).toContain('id="ww-create"');
    expect(html).toContain('id="ww-join"');
    expect(html).toContain(`href="${WEREWOLF_TV_PATH}"`);
    expect(html).toContain(`href="${WEREWOLF_ONUW_PATH}"`);
    expect(html).toContain("Daftar role (25)");
  });

  it("keeps only mode 1 in the room card, with TV and ONUW after it", () => {
    const [card, aside] = html.slice(html.indexOf('id="main-online"'), html.indexOf('id="permainan"')).split('class="lp-play-aside"');
    expect(card).toContain('id="ww-name"');
    expect(card).not.toContain(WEREWOLF_TV_PATH);
    expect(card).not.toContain(WEREWOLF_ONUW_PATH);
    expect(aside).toContain(`href="${WEREWOLF_TV_PATH}"`);
    expect(aside).toContain(`href="${WEREWOLF_ONUW_PATH}"`);
  });

  it("counts the three factions from the roster", () => {
    expect([...html.matchAll(/<b>(\d+)<\/b> role/g)].map((match) => Number(match[1]))).toEqual([15, 8, 2]);
  });

  it("shows the voice page link only when asked", () => {
    expect(html).not.toContain(WEREWOLF_VOICE_PILOT_PATH);
    expect(renderToStaticMarkup(<WerewolfSetup showVoicePilot />)).toContain(`href="${WEREWOLF_VOICE_PILOT_PATH}"`);
  });
});
