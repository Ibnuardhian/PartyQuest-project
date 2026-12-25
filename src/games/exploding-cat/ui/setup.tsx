"use client";

import "./exploding-cat.css";
import { RoomForm } from "@/components/landing/landing";
import { CatalogLink } from "@/components/site/catalog-link";
import { GameCard } from "@/components/ui/game-ui";
import { DEFAULT_SETTINGS } from "@/games/exploding-cat/contract";

/** Plain room entry until the landing page of Fase 6. */
export default function ExplodingCatSetup() {
  return <main className="ec-theme ec-setup">
    <CatalogLink />
    <h1>Exploding Cat</h1>
    <p>Tarik kartu, jangan sampai kena Exploding Cat. 2-10 pemain, masing-masing dengan HP sendiri.</p>
    <GameCard>
      <RoomForm gameKey="exploding-cat" idPrefix="ec" kicker="Online Room" nameLabel="Nama" namePlaceholder="Nama panggilanmu" createHint="Edisi dan waktu diatur di lobi." errorClass="ec-error" createSettings={{ ...DEFAULT_SETTINGS }} />
    </GameCard>
  </main>;
}
