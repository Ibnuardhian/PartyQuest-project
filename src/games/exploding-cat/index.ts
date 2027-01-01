import type { GameModule } from "@/games/types";
import { EXPLODING_CAT_SETUP_PATH, EXPLODING_CAT_TV_PATH } from "@/games/exploding-cat/paths";
import { explodingCatAssets } from "@/games/exploding-cat/ui/assets";
import { ExplodingCatCatalogCard } from "@/games/exploding-cat/ui/catalog-card";
import ExplodingCatOnlineGame from "@/games/exploding-cat/ui/online-game";
import { describeExplodingCatSettings, ExplodingCatRoomSettingsEditor } from "@/games/exploding-cat/ui/room-settings-editor";

/** Exploding Cat's entry point for the platform: Online Room only, with an optional TV. */
export const explodingCatModule: GameModule = {
  key: "exploding-cat",
  title: "Exploding Cat",
  category: "Kartu taktis",
  keywords: "kartu kucing meledak",
  setupHref: EXPLODING_CAT_SETUP_PATH,
  themeClass: "ec-theme",
  onlineSetupHref: EXPLODING_CAT_SETUP_PATH,
  CatalogCard: ExplodingCatCatalogCard,
  OnlineGame: ExplodingCatOnlineGame,
  tvSetupHref: EXPLODING_CAT_TV_PATH,
  RoomSettingsEditor: ExplodingCatRoomSettingsEditor,
  describeRoomSettings: describeExplodingCatSettings,
  assets: explodingCatAssets,
};
