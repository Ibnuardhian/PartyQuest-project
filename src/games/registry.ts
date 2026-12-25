import type { GameModule } from "@/games/types";
import { explodingCatModule } from "@/games/exploding-cat";
import { flip7VengeanceModule } from "@/games/flip-7-vengeance";
import { nineLivesModule } from "@/games/nine-lives";
import { undercoverModule } from "@/games/undercover";
import { werewolfModule } from "@/games/werewolf";

/** Games shown in the catalog, in display order. Add a new game folder here. */
export const gameModules: GameModule[] = [undercoverModule, werewolfModule, nineLivesModule, flip7VengeanceModule, explodingCatModule];

export function getGameModule(key: string) {
  return gameModules.find((game) => game.key === key) ?? null;
}

/** The game the header's "Online Room" shortcut opens. */
