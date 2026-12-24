"use client";

import "./flip-7-vengeance.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import { FLIP_7_VENGEANCE_SETUP_PATH } from "@/games/flip-7-vengeance/paths";

/** Three stacked number cards in the deck's own colors, echoing the "Flip 7" headline rule. Pure CSS, no images. */
function Stack() {
  return <div className="f7v-stack">
    <span className="f7v-card f7v-card-back"><b>0</b><i>The Zero</i></span>
    <span className="f7v-card f7v-card-mid"><b>13</b><i>Lucky 13</i></span>
    <span className="f7v-card f7v-card-front"><b>7</b><i>Flip 7</i></span>
    <span className="f7v-badge">BUST &gt; KEMBAR</span>
  </div>;
}

export function Flip7VengeanceCatalogCard() {
  return <GameCatalogCard
    id="flip-7-vengeance"
    indexLabel="GAME 04"
    title="Flip 7: Vengeance"
    tagline="Tarik terus, jangan sampai kembar!"
    genre="Kartu 108 taktis"
    minPlayers={2}
    maxPlayers={8}
    description="Kumpulkan 7 kartu angka berbeda sebelum menarik kartu kembar, sambil menyerang lawan dengan kartu aksi."
    accentColor="#dc2626"
    accentInk="#ffffff"
    bannerClassName="f7v-catalog-banner"
    artwork={<Stack />}
    action={{ label: "Pilih game", href: FLIP_7_VENGEANCE_SETUP_PATH }}
  />;
}
