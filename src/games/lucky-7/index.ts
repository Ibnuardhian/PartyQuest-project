import type { GameModule } from "@/games/types";
import { LUCKY_7_SETUP_PATH, LUCKY_7_TV_PATH } from "@/games/lucky-7/paths";
import { Lucky7CatalogCard } from "@/games/lucky-7/ui/catalog-card";
import Lucky7OnlineGame from "@/games/lucky-7/ui/online-game";
import { lucky7Assets } from "@/games/lucky-7/ui/assets";
import { describeLucky7Settings, Lucky7RoomSettingsEditor } from "@/games/lucky-7/ui/room-settings-editor";

/**
 * Lucky 7's entry point for the platform. The engine, online adapter, and setup/lobby/HP/TV screens are
 * done (docs/05 Fase 3-4); `comingSoon` is unset, so the catalog card is clickable. It also sets
 * `OnlineGameServer.usesPresence` (server/online.ts): a player offline 45s into their own turn or a pending
 * choice is auto-resolved (stay/hit, the first valid target, the self Lucky7 bonus) instead of stalling the room
 * (see AGENTS.md's Lucky 7 entry).
 */
export const lucky7Module: GameModule = {
  key: "lucky-7",
  title: "Lucky 7",
  category: "Uji keberuntungan",
  keywords: "kartu angka lucky7",
  setupHref: LUCKY_7_SETUP_PATH,
  themeClass: "l7-theme",
  assets: lucky7Assets,
  onlineSetupHref: LUCKY_7_SETUP_PATH,
  tvSetupHref: LUCKY_7_TV_PATH,
  CatalogCard: Lucky7CatalogCard,
  OnlineGame: Lucky7OnlineGame,
  RoomSettingsEditor: Lucky7RoomSettingsEditor,
  describeRoomSettings: describeLucky7Settings,
};
