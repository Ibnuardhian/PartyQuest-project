"use client";

import { MAX_PLAYERS } from "@/games/flip-7-vengeance/contract";
import "./flip-7-vengeance.css";
import "./catalog-logo.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import type { Card } from "@/games/flip-7-vengeance/contract";
import { FLIP_7_VENGEANCE_SETUP_PATH } from "@/games/flip-7-vengeance/paths";
import { CardFace } from "@/games/flip-7-vengeance/ui/card-face";

const ART: Card[] = [
  { kind: "ACTION", id: "catalog-steal", action: "STEAL" },
  { kind: "NUMBER", id: "catalog-13", value: 13, special: "LUCKY_13" },
];

export function Flip7VengeanceCatalogCard() {
  return <GameCatalogCard
    id="flip-7-vengeance"
    indexLabel="GAME 04"
    title="Flip 7: Vengeance"
    tagline="Tarik terus, jangan sampai kembar!"
    genre="Kartu 108 taktis"
    minPlayers={2}
    maxPlayers={MAX_PLAYERS}
    description="Kumpulkan 7 kartu angka berbeda sebelum menarik kartu kembar, sambil menyerang lawan dengan kartu aksi."
    accentColor="#F06452"
    accentInk="#0B1730"
    bannerClassName="f7v-catalog-banner"
    artwork={<div className="f7v-catalog-art" aria-hidden="true">
      <CardFace card={ART[0]} size="mini" tip={false} />
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here */}
      <img className="f7v-catalog-logo" src="/icons/flip-7-vengeance/logo-card.svg" width={152} height={224} alt="" />
      <CardFace card={ART[1]} size="mini" tip={false} />
    </div>}
    action={{ label: "Pilih game", href: FLIP_7_VENGEANCE_SETUP_PATH }}
  />;
}
