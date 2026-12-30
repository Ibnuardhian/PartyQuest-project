"use client";

import { useEffect, useState } from "react";
import type { GameModule } from "@/games/types";
import { preloadAssets, type AssetProgress } from "@/lib/asset-preload";

const NOTHING: AssetProgress = { done: 0, total: 0, failed: 0, ready: true };
const STARTING: AssetProgress = { done: 0, total: 0, failed: 0, ready: false };

/** The lobby's view of its game's files: loading starts as soon as the game is known. */
export function useAssetPreload(game: GameModule | null | undefined) {
  const [state, setState] = useState<{ key: string; progress: AssetProgress } | null>(null);
  useEffect(() => {
    const manifest = game?.assets?.();
    if (!game || !manifest) return;
    let live = true;
    void preloadAssets(manifest, (progress) => { if (live) setState({ key: game.key, progress }); });
    return () => { live = false; };
  }, [game]);
  if (!game?.assets) return NOTHING;
  return state?.key === game.key ? state.progress : STARTING;
}
