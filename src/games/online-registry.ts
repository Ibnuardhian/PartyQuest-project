import type { OnlineGameServer } from "@/games/online-game";
import { explodingCatOnline } from "@/games/exploding-cat/server/online";
import { flip7VengeanceOnline } from "@/games/flip-7-vengeance/server/online";
import { nineLivesOnline } from "@/games/nine-lives/server/online";
import { undercoverOnline } from "@/games/undercover/server/online";
import { werewolfOnline } from "@/games/werewolf/server/online";

/** Server-side registry of games playable in Online Room, keyed by game_rooms.game_key. */
const onlineGames: Record<string, OnlineGameServer> = {
  [undercoverOnline.key]: undercoverOnline,
  [werewolfOnline.key]: werewolfOnline,
  [nineLivesOnline.key]: nineLivesOnline,
  [flip7VengeanceOnline.key]: flip7VengeanceOnline,
  [explodingCatOnline.key]: explodingCatOnline,
};

export function getOnlineGame(key: string) {
  return Object.hasOwn(onlineGames, key) ? onlineGames[key]! : null;
}
