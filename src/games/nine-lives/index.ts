import type { GameModule } from "@/games/types";
import { DEFAULT_PLAYER_SECONDS } from "@/games/nine-lives/contract";
import { NINE_LIVES_SETUP_PATH, NINE_LIVES_TV_PATH } from "@/games/nine-lives/paths";
import { PLAYER_COLORS } from "@/games/nine-lives/theme";
import { NineLivesCatalogCard } from "@/games/nine-lives/ui/catalog-card";
import NineLivesOnlineGame from "@/games/nine-lives/ui/online-game";
import { formatPlayerSeconds, NineLivesRoomSettingsEditor } from "@/games/nine-lives/ui/room-settings-editor";

/**
 * Nine Lives' entry point for the platform. Playable as an Online Room MVP (setup page, lobby clock setting and
 * colors, phone controller, optional TV); the catalog card stays "Segera hadir" until the release checks (docs/05 §6.4).
 */
export const nineLivesModule: GameModule = {
  key: "nine-lives",
  title: "Nine Lives",
  setupHref: NINE_LIVES_SETUP_PATH,
  comingSoon: true,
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
};
