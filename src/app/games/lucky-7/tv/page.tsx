import type { Metadata } from "next";
import Lucky7TvPair from "@/games/lucky-7/ui/tv-pair";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Lucky7TvPairPage() {
  return <Lucky7TvPair />;
}
