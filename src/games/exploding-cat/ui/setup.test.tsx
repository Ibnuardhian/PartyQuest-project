import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { explodingCatModule } from "@/games/exploding-cat";
import ExplodingCatSetup from "@/games/exploding-cat/ui/setup";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

describe("Exploding Cat landing page", () => {
  const html = renderToStaticMarkup(<ExplodingCatSetup />);

  it("is released from the catalog, with the card opening the setup page", () => {
    const card = renderToStaticMarkup(<explodingCatModule.CatalogCard category={explodingCatModule.category} />);
    expect(explodingCatModule.comingSoon).toBeFalsy();
    expect(card).toContain(`href="${explodingCatModule.setupHref}"`);
    expect(card).not.toContain("Segera hadir");
  });

  it("shows the lockup, the room form, and Cara Bermain, with a target for every in-page link", () => {
    expect(html.match(/src="\/icons\/exploding-cat\/logo.svg"/g)).toHaveLength(1);
    for (const id of ["ec-name", "ec-create", "ec-join", "cara-main"]) expect(html).toContain(`id="${id}"`);
    expect(html).toContain("2–10 pemain");
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) expect(html).toContain(`id="${target}"`);
  });
});
