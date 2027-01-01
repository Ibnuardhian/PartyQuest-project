import type { ComponentType } from "react";
import type { GameCategory } from "@/games/categories";
import type { AssetManifest } from "@/lib/asset-preload";

/**
 * What a game folder (src/games/<game>/index.ts) exposes to the platform UI.
 * The catalog, lobby, and play route only talk to games through this shape.
 */
export interface RoomSettingsEditorProps {
  settings: unknown;
  playerCount: number;
  disabled: boolean;
  /** Resolves once saved; rejects when the server refuses (the lobby already shows the message). */
  onSave(settings: unknown): Promise<void>;
  /** Called with true while an autosave is pending or running, so the lobby can hold the start button until it settles. */
  onPendingChange?(pending: boolean): void;
}

export interface GameModule {
  key: string;
  title: string;
  category: GameCategory;
  /** Extra words the catalog search finds this game by (play style), besides its title and category. */
  keywords: string;
  /** Catalog card only, not playable yet: the footer does not list it as available. */
  comingSoon?: boolean;
  /** Setup page for the game (e.g. /games/<key>). */
  setupHref: string;
  /** CSS class for the game's visual theme; the platform lobby applies it so the lobby matches the catalog card. */
  themeClass?: string;
  /** Setup page opened in Online Room mode, when the game supports it. */
  onlineSetupHref?: string;
  /** The game's own catalog card, so each game keeps its visual identity. */
  CatalogCard: ComponentType<{ category: GameCategory }>;
  /** In-game screen for Online Room. */
  OnlineGame?: ComponentType<{ roomCode: string; sessionId: string }>;
  /** Page a TV/laptop opens to pair as a shared screen (lobby shows a pairing code to the host). */
  tvSetupHref?: string;
  /** Host-only lobby editor for room settings; saved through PATCH /api/rooms/[code]/settings. */
  RoomSettingsEditor?: ComponentType<RoomSettingsEditorProps>;
  /** Short format badge for the invite preview (e.g. a game variant); null when the game has a single format. */
  roomModeLabel?(settings: unknown): string | null;
  /**
   * Labels and colors for the room color keys the game's adapter offers (`OnlineGameServer.memberColors`); the lobby
   * shows a picker and tints each member's avatar with it.
   */
  memberColorOptions?: ReadonlyArray<{ key: string; label: string; hex: string }>;
  /** Files the lobby and TV put on the device before the first round; the lobby waits for them (`lib/asset-preload.ts`). */
  assets?(): AssetManifest;
  /** Human-readable room settings for the lobby. */
  describeRoomSettings?(settings: unknown): Array<{ label: string; value: string }>;
}
