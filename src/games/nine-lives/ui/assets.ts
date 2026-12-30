import type { AssetManifest } from "@/lib/asset-preload";
import { SFX_URLS } from "./sfx";

export const nineLivesAssets = (): AssetManifest => ({ audio: SFX_URLS(), fonts: ["/fonts/nunito-latin-var.woff2"] });
