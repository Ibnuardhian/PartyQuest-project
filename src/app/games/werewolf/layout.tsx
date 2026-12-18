import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteIcons } from "@/lib/site-icons";

// 5-16 pemain untuk Classic, 3-10 untuk ONUW (contract.ts: CLASSIC vs ONUW_MIN/MAX_PLAYERS).
const WEREWOLF_DESCRIPTION =
  "Game deduksi sosial untuk 3-16 pemain (Classic atau One Night). Narator suara memandu malam; setiap pemain beraksi diam-diam dari HP masing-masing.";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon and home-screen icon. */
export const metadata: Metadata = {
  ...siteIcons("werewolf"),
  title: "Werewolf — PartyQuest",
  description: WEREWOLF_DESCRIPTION,
  openGraph: {
    title: "Werewolf — PartyQuest",
    description: WEREWOLF_DESCRIPTION,
  },
};

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
