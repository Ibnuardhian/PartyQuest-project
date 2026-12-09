import type { Metadata } from "next";
import WerewolfTvPair from "@/games/werewolf/ui/tv-pair";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function WerewolfTvPairPage() {
  return <WerewolfTvPair />;
}
