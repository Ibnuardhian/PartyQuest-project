import type { AssetManifest } from "@/lib/asset-preload";
import { cardArtUrls } from "./card";

export const explodingCatAssets = (): AssetManifest => ({
  images: cardArtUrls(),
  audio: ["draw.mp3", "explode.mp3", "shuffle.mp3", "win.m4a"].map((file) => `/audio/exploding-cat/sfx/${file}`),
  fonts: ["/fonts/space-grotesk-latin-var.woff2", "/fonts/inter-latin-var.woff2"],
});
