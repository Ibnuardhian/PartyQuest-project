import type { AssetManifest } from "@/lib/asset-preload";
import { SFX_URLS } from "./sfx";

export const lucky7Assets = (): AssetManifest => ({ audio: SFX_URLS(), fonts: ["/fonts/barlow-condensed-800-latin.woff2"] });
