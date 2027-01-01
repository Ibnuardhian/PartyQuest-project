import type { GameModule } from "@/games/types";
import { DEFAULT_PLAYER_SECONDS } from "@/games/nine-lives/contract";
import { NINE_LIVES_SETUP_PATH, NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";
import { PLAYER_COLORS } from "@/games/nine-lives/theme";
import { NineLivesCatalogCard } from "@/games/nine-lives/ui/catalog-card";
import NineLivesOnlineGame from "@/games/nine-lives/ui/online-game";
import { formatPlayerSeconds, NineLivesRoomSettingsEditor } from "@/games/nine-lives/ui/room-settings-editor";
import { nineLivesAssets } from "@/games/nine-lives/ui/assets";

/**
 * Nine Lives' entry point for the platform: Online Room only (setup page, lobby clock setting and colors, phone
 * controller, optional TV).
 */
export const nineLivesModule: GameModule = {
  key: "nine-lives",
  title: "Nine Lives",
  category: "Kartu taktis",
  keywords: "kartu hitung sampai 9",
  setupHref: NINE_LIVES_SETUP_PATH,
  themeClass: "nine-lives-theme",
  onlineSetupHref: NINE_LIVES_SETUP_PATH,
  tvSetupHref: NINE_LIVES_TV_PATH,
  CatalogCard: NineLivesCatalogCard,
  OnlineGame: NineLivesOnlineGame,
  RoomSettingsEditor: NineLivesRoomSettingsEditor,
  memberColorOptions: PLAYER_COLORS,
  describeRoomSettings(raw) {
    const seconds = (raw as { playerSeconds?: number } | null)?.playerSeconds ?? DEFAULT_PLAYER_SECONDS;
    return [{ label: "Waktu per pemain", value: formatPlayerSeconds(seconds) }];
  },
  assets: nineLivesAssets,
};
