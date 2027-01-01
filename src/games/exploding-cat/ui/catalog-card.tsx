"use client";

import type { GameCategory } from "@/games/categories";
import "./exploding-cat.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { EXPLODING_CAT_SETUP_PATH } from "@/games/exploding-cat/paths";

export function ExplodingCatCatalogCard({ category }: { category: GameCategory }) {
  return <GameCatalogCard
    id="exploding-cat"
    indexLabel="GAME 05"
    title="Exploding Cat"
    tagline="Tarik kartu, jangan sampai meledak!"
    genre={category}
    minPlayers={2}
    maxPlayers={10}
    description="Mainkan aksi, lempar Nope, dan selipkan Exploding Cat ke giliran lawan."
    accentColor="#b51f2b"
    accentInk="#ffffff"
    bannerClassName="ec-catalog-banner"
    artwork={<>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static PNG; next/image adds nothing here */}
      <img className="gcc-art-icon" src="/icons/exploding-cat/icon-192.png" width={192} height={192} alt="" />
    </>}
    action={{ label: "Pilih game", href: EXPLODING_CAT_SETUP_PATH }}
  />;
}
