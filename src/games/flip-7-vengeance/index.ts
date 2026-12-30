import type { GameModule } from "@/games/types";
import { FLIP_7_VENGEANCE_SETUP_PATH, FLIP_7_VENGEANCE_TV_PATH } from "@/games/flip-7-vengeance/paths";
import { Flip7VengeanceCatalogCard } from "@/games/flip-7-vengeance/ui/catalog-card";
import Flip7OnlineGame from "@/games/flip-7-vengeance/ui/online-game";
import { preloadAssets } from "@/games/flip-7-vengeance/ui/sfx";
import { describeFlip7Settings, Flip7RoomSettingsEditor } from "@/games/flip-7-vengeance/ui/room-settings-editor";

/**
 * Flip 7: Vengeance's entry point for the platform. The engine, online adapter, and setup/lobby/HP/TV screens are
 * done (docs/05 Fase 3-4); `comingSoon` is unset, so the catalog card is clickable. It also sets
 * `OnlineGameServer.usesPresence` (server/online.ts): a player offline 45s into their own turn or a pending
 * choice is auto-resolved (stay/hit, the first valid target, the self Flip7 bonus) instead of stalling the room
 * (see AGENTS.md's Flip 7 entry).
 */
export const flip7VengeanceModule: GameModule = {
  key: "flip-7-vengeance",
  title: "Flip 7: Vengeance",
  keywords: "kartu taktis angka flip7",
  setupHref: FLIP_7_VENGEANCE_SETUP_PATH,
  themeClass: "f7v-theme",
  preload: preloadAssets,
  onlineSetupHref: FLIP_7_VENGEANCE_SETUP_PATH,
  tvSetupHref: FLIP_7_VENGEANCE_TV_PATH,
  CatalogCard: Flip7VengeanceCatalogCard,
  OnlineGame: Flip7OnlineGame,
  RoomSettingsEditor: Flip7RoomSettingsEditor,
  describeRoomSettings: describeFlip7Settings,
};
