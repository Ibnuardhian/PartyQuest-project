import { DEFAULT_SETTINGS } from "@/games/exploding-cat/contract";
import { explodingCatBots } from "@/games/exploding-cat/dev/bots";
import { describeStep } from "@/games/exploding-cat/dev/describe";
import { explodingCatScenarios } from "@/games/exploding-cat/dev/scenarios";
import { explodingCatOnline } from "@/games/exploding-cat/server/online";
import ExplodingCatOnlineGame from "@/games/exploding-cat/ui/online-game";
import ExplodingCatTvStage from "@/games/exploding-cat/ui/tv-stage";
import AdapterBench from "@/dev/adapter-bench";

/** Exploding Cat's sandbox: the real adapter, bots on the other seats, the phone and TV screens, and the public log. */
export default function ExplodingCatBench() {
  return <AdapterBench title="Exploding Cat" game={explodingCatOnline} Screen={ExplodingCatOnlineGame} Tv={ExplodingCatTvStage} bots={explodingCatBots} settings={DEFAULT_SETTINGS} describe={describeStep} scenarios={explodingCatScenarios} />;
}
