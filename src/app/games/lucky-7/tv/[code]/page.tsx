import type { Metadata } from "next";
import Lucky7TvStage from "@/games/lucky-7/ui/tv-stage";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function Lucky7TvStagePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <Lucky7TvStage code={code.toUpperCase()} />;
}
