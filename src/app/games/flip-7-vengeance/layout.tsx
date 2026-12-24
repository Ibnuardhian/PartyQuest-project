import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

const FLIP_7_VENGEANCE_DESCRIPTION =
  "Game kartu taktis untuk 2-8 pemain. Tarik kartu angka sampai tujuh berbeda untuk Flip 7, tapi satu kartu kembar membuatmu meledak dan kehilangan skor ronde.";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, tab title, and description. */
export const metadata: Metadata = (() => {
  const title = gameTitle(getGameModule("flip-7-vengeance")?.title ?? "flip-7-vengeance");
  return {
    ...siteIcons("flip-7-vengeance"),
    title,
    description: FLIP_7_VENGEANCE_DESCRIPTION,
    openGraph: { title, description: FLIP_7_VENGEANCE_DESCRIPTION },
  };
})();

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
