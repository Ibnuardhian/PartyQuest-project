"use client";

import "./nine-lives.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { NINE_LIVES_SETUP_PATH } from "@/games/nine-lives/paths";

/** Three fanned cards in the deck's own colors, with the "BATAS: 9" pill (docs/03 §1.2). Pure CSS, no images. */
function Fan() {
  return <div className="nl-fan">
    <span className="nl-card nl-card-left"><b>-2</b><i>Kurangi 2</i></span>
    <span className="nl-card nl-card-mid"><b>+4</b><i>Tambah 4</i></span>
    <span className="nl-card nl-card-front"><b>9</b><i>SET KE 9</i></span>
    <span className="nl-limit">BATAS: 9</span>
  </div>;
}

export function NineLivesCatalogCard() {
  return <GameCatalogCard
    id="nine-lives"
    indexLabel="GAME 03"
    title="Nine Lives"
    tagline="Hitung sampai 9, jangan sampai meledak!"
    genre="Kartu taktis"
    minPlayers={2}
    maxPlayers={8}
    description="Mainkan kartu, jaga total meja tidak lewat 9, dan paksa lawan meledak untuk mencuri kartu poinnya."
    accentColor="#7c3aed"
    accentInk="#ffffff"
    bannerClassName="nl-catalog-banner"
    artwork={<>
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here */}
      <img className="nl-catalog-logo" src="/icons/nine-lives/logo.svg" width={533} height={274} alt="" />
      <Fan />
    </>}
    action={{ label: "Pilih game", href: NINE_LIVES_SETUP_PATH }}
  />;
}
