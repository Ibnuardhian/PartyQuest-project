import type { Metadata } from "next";
import ExplodingCatTvStage from "@/games/exploding-cat/ui/tv-stage";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ExplodingCatTvStagePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <ExplodingCatTvStage code={code.toUpperCase()} />;
}
