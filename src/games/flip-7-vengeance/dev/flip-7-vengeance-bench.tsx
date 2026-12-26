import { flip7Bots } from "@/games/flip-7-vengeance/dev/bots";
import { flip7Scenarios } from "@/games/flip-7-vengeance/dev/scenarios";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";
import Flip7OnlineGame from "@/games/flip-7-vengeance/ui/online-game";
import Flip7VengeanceTvStage from "@/games/flip-7-vengeance/ui/tv-stage";
import AdapterBench from "@/dev/adapter-bench";

/** Flip 7: Vengeance's sandbox (docs/05): the real adapter, run with stand-in players, phone screen, and TV. */
export default function Flip7VengeanceBench() {
  return <AdapterBench title="Flip 7: Vengeance" game={flip7VengeanceOnline} Screen={Flip7OnlineGame} Tv={Flip7VengeanceTvStage} bots={flip7Bots} settings={{ targetScore: 200, brutalMode: false }} scenarios={flip7Scenarios} />;
}
