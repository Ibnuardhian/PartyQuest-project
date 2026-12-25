import { DEFAULT_SETTINGS } from "@/games/exploding-cat/contract";
import { explodingCatBots } from "@/games/exploding-cat/dev/bots";
import { describeStep } from "@/games/exploding-cat/dev/describe";
import { explodingCatOnline } from "@/games/exploding-cat/server/online";
import ExplodingCatOnlineGame from "@/games/exploding-cat/ui/online-game";
import AdapterBench from "@/dev/adapter-bench";

/** Exploding Cat's sandbox: the real adapter, bots on the other seats, the phone screen, and the public log. */
export default function ExplodingCatBench() {
  return <AdapterBench title="Exploding Cat" game={explodingCatOnline} Screen={ExplodingCatOnlineGame} bots={explodingCatBots} settings={DEFAULT_SETTINGS} describe={describeStep} />;
}
