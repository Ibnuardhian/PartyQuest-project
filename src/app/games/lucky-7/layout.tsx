import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

const LUCKY_7_DESCRIPTION =
  "Game kartu taktis untuk 2-12 pemain. Tarik kartu angka sampai tujuh berbeda untuk Lucky 7, tapi satu kartu kembar membuatmu BUST dan kehilangan skor ronde.";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, tab title, and description. */
export const metadata: Metadata = (() => {
  const title = gameTitle(getGameModule("lucky-7")?.title ?? "lucky-7");
  return {
    ...siteIcons("lucky-7"),
    title,
    description: LUCKY_7_DESCRIPTION,
    openGraph: { title, description: LUCKY_7_DESCRIPTION },
  };
})();

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
