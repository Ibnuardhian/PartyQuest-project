import type { GameModule } from "@/games/types";
import { FLIP_7_VENGEANCE_SETUP_PATH, FLIP_7_VENGEANCE_TV_PATH } from "@/games/flip-7-vengeance/paths";
import { Flip7VengeanceCatalogCard } from "@/games/flip-7-vengeance/ui/catalog-card";
import Flip7OnlineGame from "@/games/flip-7-vengeance/ui/online-game";
import { describeFlip7Settings, Flip7RoomSettingsEditor } from "@/games/flip-7-vengeance/ui/room-settings-editor";

/**
 * Flip 7: Vengeance's entry point for the platform. The engine, online adapter, and setup/lobby/HP/TV screens are
 * done (docs/05 Fase 3-4); `comingSoon` is unset, so the catalog card is clickable. Known limitation: it doesn't
 * set `OnlineGameServer.usesPresence` yet, so a player who goes offline mid-turn stalls the room until the host
 * uses "Ulang game" (see AGENTS.md's Flip 7 entry).
 */
export const flip7VengeanceModule: GameModule = {
  key: "flip-7-vengeance",
  title: "Flip 7: Vengeance",
  setupHref: FLIP_7_VENGEANCE_SETUP_PATH,
  themeClass: "f7v-theme",
  onlineSetupHref: FLIP_7_VENGEANCE_SETUP_PATH,
  tvSetupHref: FLIP_7_VENGEANCE_TV_PATH,
  CatalogCard: Flip7VengeanceCatalogCard,
  OnlineGame: Flip7OnlineGame,
  RoomSettingsEditor: Flip7RoomSettingsEditor,
  describeRoomSettings: describeFlip7Settings,
};
