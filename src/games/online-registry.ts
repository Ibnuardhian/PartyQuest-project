import type { OnlineGameServer } from "@/games/online-game";
import { explodingCatOnline } from "@/games/exploding-cat/server/online";
import { lucky7Online } from "@/games/lucky-7/server/online";
import { nineLivesOnline } from "@/games/nine-lives/server/online";
import { undercoverOnline } from "@/games/undercover/server/online";
import { werewolfOnline } from "@/games/werewolf/server/online";

/** Server-side registry of games playable in Online Room, keyed by game_rooms.game_key. */
const onlineGames: Record<string, OnlineGameServer> = {
  [undercoverOnline.key]: undercoverOnline,
  [werewolfOnline.key]: werewolfOnline,
  [nineLivesOnline.key]: nineLivesOnline,
  [lucky7Online.key]: lucky7Online,
  [explodingCatOnline.key]: explodingCatOnline,
};

export function getOnlineGame(key: string) {
  return Object.hasOwn(onlineGames, key) ? onlineGames[key]! : null;
}
