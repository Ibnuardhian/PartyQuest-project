import type { Metadata } from "next";
import ExplodingCatTvPair from "@/games/exploding-cat/ui/tv-pair";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ExplodingCatTvPairPage() {
  return <ExplodingCatTvPair />;
}
