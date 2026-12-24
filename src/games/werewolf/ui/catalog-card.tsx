"use client";

import "./werewolf.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { WEREWOLF_SETUP_PATH } from "@/games/werewolf/paths";

export function WerewolfCatalogCard() {
  return <GameCatalogCard
    id="werewolf"
    indexLabel="GAME 02"
    title="Werewolf"
    tagline="Narator suara, semua orang ikut main"
    genre="Deduksi sosial"
    minPlayers={5}
    maxPlayers={16}
    description="Narator suara memandu setiap malam. Setiap pemain menjalankan perannya diam-diam dari HP sendiri."
    accentColor="#38bdf8"
    accentInk="#020617"
    bannerClassName="ww-catalog-banner"
    artwork={<>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here */}
      <img className="ww-catalog-logo" src="/icons/werewolf/logo-dark.svg" width={551} height={248} alt="" />
    </>}
    action={{ label: "Pilih game", href: WEREWOLF_SETUP_PATH }}
  />;
}
