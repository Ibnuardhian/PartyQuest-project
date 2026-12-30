import type { AssetManifest } from "@/lib/asset-preload";

/** The voice pack (12 MB) is left out on purpose: each line loads when the narrator needs it. */
export const werewolfAssets = (): AssetManifest => ({ fonts: ["/fonts/pirata-one-latin.woff2"] });
