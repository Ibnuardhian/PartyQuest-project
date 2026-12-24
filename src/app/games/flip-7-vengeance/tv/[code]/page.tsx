import type { Metadata } from "next";
import Flip7VengeanceTvStage from "@/games/flip-7-vengeance/ui/tv-stage";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Flip7VengeanceTvStagePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Flip7VengeanceTvStage code={code.toUpperCase()} />;
}
