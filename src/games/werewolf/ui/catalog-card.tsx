"use client";

import type { GameCategory } from "@/games/categories";
import "./werewolf.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { WEREWOLF_SETUP_PATH } from "@/games/werewolf/paths";

export function WerewolfCatalogCard({ category }: { category: GameCategory }) {
  return <GameCatalogCard
    id="werewolf"
    indexLabel="GAME 02"
    title="Werewolf"
    tagline="Narator suara, semua orang ikut main"
    genre={category}
    minPlayers={5}
    maxPlayers={16}
    description="Narator suara memandu setiap malam. Setiap pemain menjalankan perannya diam-diam dari HP sendiri."
    accentColor="#38bdf8"
    accentInk="#020617"
    bannerClassName="ww-catalog-banner"
    artwork={<>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static PNG; next/image adds nothing here */}
      <img className="gcc-art-icon" src="/icons/werewolf/icon-192.png" width={192} height={192} alt="" />
    </>}
    action={{ label: "Pilih game", href: WEREWOLF_SETUP_PATH }}
  />;
}
