import type { Metadata } from "next";
import NineLivesSetup from "@/games/nine-lives/ui/nine-lives-setup";

export const metadata: Metadata = { title: "Nine Lives — PartyQuest" };

export default function NineLivesPage() {
  return <NineLivesSetup />;
}
