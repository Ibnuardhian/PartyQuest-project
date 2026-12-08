import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { gameModules } from "@/games/registry";
import { siteIcons } from "@/lib/site-icons";

const publicPath = (url: string) => join(process.cwd(), "public", url);

describe("site icons", () => {
  it("every icon set the metadata points at exists, for the platform and each game", () => {
    for (const slug of ["partyquest", ...gameModules.map((game) => game.key)]) {
      const { icons, manifest } = siteIcons(slug);
      const list = icons && typeof icons === "object" && "icon" in icons && Array.isArray(icons.icon) ? icons.icon : [];
      for (const icon of list) expect(existsSync(publicPath(typeof icon === "string" ? icon : String((icon as { url: string | URL }).url))), `${slug} icon`).toBe(true);
      expect(existsSync(publicPath(`/icons/${slug}/apple-touch-icon.png`)), `${slug} apple`).toBe(true);
      const parsed = JSON.parse(readFileSync(publicPath(String(manifest)), "utf8")) as { icons: Array<{ src: string }> };
      for (const icon of parsed.icons) expect(existsSync(publicPath(icon.src)), `${slug} ${icon.src}`).toBe(true);
    }
  });
});
