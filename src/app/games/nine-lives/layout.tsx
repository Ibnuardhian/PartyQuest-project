import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteIcons } from "@/lib/site-icons";

const NINE_LIVES_DESCRIPTION =
  "Game kartu taktis untuk 2-8 pemain. Mainkan kartu, jaga total meja tidak lewat 9, dan paksa lawan meledak untuk mencuri kartu poinnya.";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon, home-screen icon, and description. */
export const metadata: Metadata = {
  ...siteIcons("nine-lives"),
  title: "Nine Lives — PartyQuest",
  description: NINE_LIVES_DESCRIPTION,
  openGraph: {
    title: "Nine Lives — PartyQuest",
    description: NINE_LIVES_DESCRIPTION,
  },
};

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
