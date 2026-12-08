import type { Metadata } from "next";
import NineLivesTvPair from "@/games/nine-lives/ui/tv-pair";

export const metadata: Metadata = { title: "Layar TV Nine Lives — PartyQuest", robots: { index: false, follow: false } };

export default function NineLivesTvPairPage() {
  return <NineLivesTvPair />;
}
