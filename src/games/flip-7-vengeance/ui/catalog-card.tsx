"use client";

import "./flip-7-vengeance.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import type { Card } from "@/games/flip-7-vengeance/contract";
import { FLIP_7_VENGEANCE_SETUP_PATH } from "@/games/flip-7-vengeance/paths";
import { CardFace } from "@/games/flip-7-vengeance/ui/card-face";

const ART: Card[] = [
  { kind: "ACTION", id: "catalog-steal", action: "STEAL" },
  { kind: "NUMBER", id: "catalog-7", value: 7, special: null },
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
    maxPlayers={8}
    description="Kumpulkan 7 kartu angka berbeda sebelum menarik kartu kembar, sambil menyerang lawan dengan kartu aksi."
    accentColor="#F06452"
    accentInk="#0B1730"
    bannerClassName="f7v-catalog-banner"
    artwork={<div className="f7v-catalog-art" aria-hidden="true">{ART.map((card) => <CardFace key={card.id} card={card} size="mini" tip={false} />)}</div>}
    action={{ label: "Pilih game", href: FLIP_7_VENGEANCE_SETUP_PATH }}
  />;
}
