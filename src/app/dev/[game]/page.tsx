import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { requireDevAccess } from "@/dev/guard";
import DevBench from "@/games/dev-benches";
import { isDevGame } from "@/games/dev-games";

export const metadata: Metadata = { title: "Dev sandbox", robots: { index: false, follow: false } };

export default async function DevGamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  if (!isDevGame(game)) notFound();
  await requireDevAccess(`/dev/${game}`);
  return <DevBench gameKey={game} />;
}
