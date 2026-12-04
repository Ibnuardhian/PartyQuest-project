import type { GameModule } from "@/games/types";
import { NINE_LIVES_SETUP_PATH } from "@/games/nine-lives/paths";
import { NineLivesCatalogCard } from "@/games/nine-lives/ui/catalog-card";

/**
 * Nine Lives' entry point for the platform. Catalog card only for now (status "Segera hadir"). The pure engine and
 * card data exist (`engine/`, `deck.ts`); the online adapter, TV/phone screens, and `/dev` bench follow the plan in
 * `docs/05-implementation-tasklist.md`.
 */
export const nineLivesModule: GameModule = {
  key: "nine-lives",
  title: "Nine Lives",
  setupHref: NINE_LIVES_SETUP_PATH,
  comingSoon: true,
  CatalogCard: NineLivesCatalogCard,
};
