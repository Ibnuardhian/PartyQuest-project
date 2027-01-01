"use client";

import type { GameCategory } from "@/games/categories";
import { MAX_PLAYERS } from "@/games/lucky-7/contract";
import "./lucky-7.css";
import "./catalog-logo.css";
import { GameCatalogCard } from "@/components/catalog/game-catalog-card";
import type { Card } from "@/games/lucky-7/contract";
import { LUCKY_7_SETUP_PATH } from "@/games/lucky-7/paths";
import { CardFace } from "@/games/lucky-7/ui/card-face";

const ART: Card[] = [
  { kind: "ACTION", id: "catalog-steal", action: "STEAL" },
  { kind: "NUMBER", id: "catalog-13", value: 13, special: "LUCKY_13" },
];

export function Lucky7CatalogCard({ category }: { category: GameCategory }) {
  return <GameCatalogCard
    id="lucky-7"
    indexLabel="GAME 04"
    title="Lucky 7"
    tagline="Tarik terus, jangan sampai kembar!"
    genre={category}
    minPlayers={2}
    maxPlayers={MAX_PLAYERS}
    description="Kumpulkan 7 kartu angka berbeda sebelum menarik kartu kembar, sambil menyerang lawan dengan kartu aksi."
    accentColor="#F06452"
    accentInk="#0B1730"
    bannerClassName="l7-catalog-banner"
    artwork={<div className="l7-catalog-art" aria-hidden="true">
      <CardFace card={ART[0]} size="mini" tip={false} />
      {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG; next/image adds nothing here */}
      <img className="l7-catalog-logo" src="/icons/lucky-7/logo-card.svg" width={152} height={224} alt="" />
      <CardFace card={ART[1]} size="mini" tip={false} />
    </div>}
    action={{ label: "Pilih game", href: LUCKY_7_SETUP_PATH }}
  />;
}
