"use client";

import AdapterBench from "@/dev/adapter-bench";
import { undercoverBots } from "@/games/undercover/dev/bots";
import { undercoverOnline } from "@/games/undercover/server/online";
import OnlineGame from "@/games/undercover/ui/online-game";

/** Undercover's sandbox: its own online screen, its adapter, and stand-in players, on the shared bench. */
export default function UndercoverBench() {
  return <AdapterBench title="Undercover" game={undercoverOnline} Screen={OnlineGame} bots={undercoverBots} settings={{ category: "makanan", undercoverCount: 1, mrWhiteEnabled: true, clueMinutes: 3 }} />;
}
