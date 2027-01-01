import { lucky7Bots } from "@/games/lucky-7/dev/bots";
import { lucky7Scenarios } from "@/games/lucky-7/dev/scenarios";
import { lucky7Online } from "@/games/lucky-7/server/online";
import Lucky7OnlineGame from "@/games/lucky-7/ui/online-game";
import Lucky7TvStage from "@/games/lucky-7/ui/tv-stage";
import AdapterBench from "@/dev/adapter-bench";

/** Lucky 7's sandbox (docs/05): the real adapter, run with stand-in players, phone screen, and TV. */
export default function Lucky7Bench() {
  return <AdapterBench title="Lucky 7" game={lucky7Online} Screen={Lucky7OnlineGame} Tv={Lucky7TvStage} bots={lucky7Bots} settings={{ targetScore: 200, brutalMode: false }} scenarios={lucky7Scenarios} />;
}
