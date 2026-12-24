import type { Metadata } from "next";
import Flip7VengeanceTvPair from "@/games/flip-7-vengeance/ui/tv-pair";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Flip7VengeanceTvPairPage() {
  return <Flip7VengeanceTvPair />;
}
