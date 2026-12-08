import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteIcons } from "@/lib/site-icons";

/** Every page of this game (setup, TV, and the rest) shows the game's own favicon and home-screen icon. */
export const metadata: Metadata = siteIcons("nine-lives");

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
