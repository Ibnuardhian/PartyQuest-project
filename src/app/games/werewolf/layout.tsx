import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, and tab title. */
export const metadata: Metadata = { ...siteIcons("werewolf"), title: gameTitle(getGameModule("werewolf")?.title ?? "werewolf") };

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
