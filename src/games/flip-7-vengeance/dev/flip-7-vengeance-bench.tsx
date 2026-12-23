import { flip7Bots } from "@/games/flip-7-vengeance/dev/bots";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";
import Flip7OnlineGame from "@/games/flip-7-vengeance/ui/online-game";
import AdapterBench from "@/dev/adapter-bench";

/** Flip 7: Vengeance's sandbox (docs/05 Fase 1 v1 step 3): the real v1 adapter, run with stand-in players. No TV yet (deferred). */
export default function Flip7VengeanceBench() {
  return <AdapterBench title="Flip 7: Vengeance" game={flip7VengeanceOnline} Screen={Flip7OnlineGame} bots={flip7Bots} settings={{ targetScore: 200, brutalMode: false }} />;
}
