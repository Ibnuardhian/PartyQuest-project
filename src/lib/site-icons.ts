import type { Metadata } from "next";

/** Every game page names its game first in the browser tab: "[Game] - PartyQuest". */
export function gameTitle(game: string) {
  return `${game} - PartyQuest`;
}

/**
 * Favicon, home-screen icon, and web manifest for one icon set in public/icons/<slug>/ (the platform's "partyquest", or a
 * game key). A route segment exports these in its metadata; nested pages inherit them.
 */
export function siteIcons(slug: string): Pick<Metadata, "icons" | "manifest"> {
  const base = `/icons/${slug}`;
  return {
    icons: {
      icon: [{ url: `${base}/favicon.ico`, sizes: "48x48" }, { url: `${base}/icon.svg`, type: "image/svg+xml" }],
      apple: `${base}/apple-touch-icon.png`,
    },
    manifest: `${base}/site.webmanifest`,
  };
}
