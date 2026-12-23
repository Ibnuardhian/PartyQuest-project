import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

const UNDERCOVER_DESCRIPTION =
  "Game tebak kata untuk 3-12 pemain. Temukan siapa yang mendapat kata berbeda lewat petunjuk lisan dan voting.";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, tab title, and description. */
export const metadata: Metadata = (() => {
  const title = gameTitle(getGameModule("undercover")?.title ?? "undercover");
  return {
    ...siteIcons("undercover"),
    title,
    description: UNDERCOVER_DESCRIPTION,
    openGraph: { title, description: UNDERCOVER_DESCRIPTION },
  };
})();

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
