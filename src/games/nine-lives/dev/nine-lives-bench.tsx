"use client";

import AdapterBench from "@/dev/adapter-bench";
import { DEFAULT_PLAYER_SECONDS } from "@/games/nine-lives/contract";
import { nineLivesBots } from "@/games/nine-lives/dev/bots";
import { describeNineLives } from "@/games/nine-lives/dev/score-log";
import { nineLivesOnline } from "@/games/nine-lives/server/online";
import NineLivesOnlineGame from "@/games/nine-lives/ui/online-game";
import NineLivesTvStage from "@/games/nine-lives/ui/tv-stage";

/** Nine Lives' sandbox: the real adapter, the phone controller, the TV, and mixed bots (aman, nekat, peledak by seat). It plays by itself and starts a new game after each one ends; set "Putar otomatis" to Mati to take over. */
export default function NineLivesBench() {
  return <AdapterBench title="Nine Lives" game={nineLivesOnline} Screen={NineLivesOnlineGame} Tv={NineLivesTvStage} bots={nineLivesBots} describe={describeNineLives} autoStart="fast" loop liveScreens settings={{ playerSeconds: DEFAULT_PLAYER_SECONDS }} />;
}
