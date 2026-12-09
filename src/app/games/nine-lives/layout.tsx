import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, and tab title. */
export const metadata: Metadata = { ...siteIcons("nine-lives"), title: gameTitle(getGameModule("nine-lives")?.title ?? "nine-lives") };

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
