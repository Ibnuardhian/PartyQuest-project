import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getGameModule } from "@/games/registry";
import { gameTitle, siteIcons } from "@/lib/site-icons";

const EXPLODING_CAT_DESCRIPTION = "Game kartu untuk 2-10 pemain: tarik kartu, jinakkan Exploding Cat, dan jadilah yang terakhir bertahan.";

export const metadata: Metadata = (() => {
  const title = gameTitle(getGameModule("exploding-cat")?.title ?? "Exploding Cat");
  return {
    ...siteIcons("exploding-cat"),
    title,
    description: EXPLODING_CAT_DESCRIPTION,
    openGraph: { title, description: EXPLODING_CAT_DESCRIPTION },
  };
})();

export default function GameLayout({ children }: { children: ReactNode }) {
  return children;
}
