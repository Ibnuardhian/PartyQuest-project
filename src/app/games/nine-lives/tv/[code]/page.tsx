import type { Metadata } from "next";
import NineLivesTvStage from "@/games/nine-lives/ui/tv-stage";

export const metadata: Metadata = { title: "Layar TV Nine Lives — PartyQuest", robots: { index: false, follow: false } };

export default async function NineLivesTvStagePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <NineLivesTvStage code={code.toUpperCase()} />;
}
