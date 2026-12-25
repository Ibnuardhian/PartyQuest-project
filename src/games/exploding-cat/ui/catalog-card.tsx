"use client";

import "./exploding-cat.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { EXPLODING_CAT_SETUP_PATH } from "@/games/exploding-cat/paths";

export function ExplodingCatCatalogCard() {
  return <GameCatalogCard
    id="exploding-cat"
    indexLabel="GAME 05"
    title="Exploding Cat"
    tagline="Tarik kartu, jangan sampai meledak!"
    genre="Kartu taktis"
    minPlayers={2}
    maxPlayers={10}
    description="Mainkan aksi, lempar Nope, dan selipkan Exploding Cat ke giliran lawan."
    accentColor="#a91d27"
    accentInk="#ffffff"
    comingSoon
    // eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here
    artwork={<img className="ec-catalog-art" src="/icons/exploding-cat/icon.svg" width={96} height={96} alt="" />}
    action={{ label: "Pilih game", href: EXPLODING_CAT_SETUP_PATH }}
  />;
}
