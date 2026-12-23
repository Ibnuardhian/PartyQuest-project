import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

// 5-16 pemain untuk Classic, 3-10 untuk ONUW (contract.ts: CLASSIC vs ONUW_MIN/MAX_PLAYERS).
const WEREWOLF_DESCRIPTION =
  "Game deduksi sosial untuk 3-16 pemain (Classic atau One Night). Narator suara memandu malam; setiap pemain beraksi diam-diam dari HP masing-masing.";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, tab title, and description. */
export const metadata: Metadata = (() => {
  const title = gameTitle(getGameModule("werewolf")?.title ?? "werewolf");
  return {
    ...siteIcons("werewolf"),
    title,
    description: WEREWOLF_DESCRIPTION,
    openGraph: { title, description: WEREWOLF_DESCRIPTION },
  };
})();

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
