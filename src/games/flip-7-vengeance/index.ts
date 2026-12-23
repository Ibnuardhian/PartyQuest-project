import type { GameModule } from "@/games/types";
import { FLIP_7_VENGEANCE_SETUP_PATH } from "@/games/flip-7-vengeance/paths";
import { Flip7VengeanceCatalogCard } from "@/games/flip-7-vengeance/ui/catalog-card";

/**
 * Flip 7: Vengeance's entry point for the platform. The engine and online adapter are done (docs/README.md), but
 * there's still no setup/TV/HP screen or catalog setup page (Fase 3). Keep comingSoon until the game is actually
 * playable from the catalog.
 */
export const flip7VengeanceModule: GameModule = {
  key: "flip-7-vengeance",
  title: "Flip 7: Vengeance",
  comingSoon: true,
  setupHref: FLIP_7_VENGEANCE_SETUP_PATH,
  CatalogCard: Flip7VengeanceCatalogCard,
};
