"use client";

import "./exploding-cat.css";
import { useState } from "react";
import { RoomForm } from "@/components/landing/landing";
import { CatalogLink } from "@/components/site/catalog-link";
import { GameCard } from "@/components/ui/game-ui";
import { RulesSheet } from "@/components/ui/rules-sheet";
import { DEFAULT_SETTINGS } from "../contract";
import { CardFace } from "./card";
import { QUICK_RULES, RULE_SECTIONS } from "./rules-text";

/** Room entry. The promotional landing page is Fase 6. */
export default function ExplodingCatSetup() {
  const [rules, setRules] = useState(false);
  return <main className="ec-theme ec-setup">
    <CatalogLink />
    <header className="ec-hero">
      <h1>Exploding Cat</h1>
      <p>Tarik kartu, jangan sampai meledak. 2-10 pemain, masing-masing dengan HP sendiri.</p>
      <div className="ec-hero-cards" aria-hidden="true"><CardFace type="defuse" /><CardFace type="bomb" /><CardFace type="nope" /></div>
      <button type="button" className="ec-ghost" onClick={() => setRules(true)}>Cara Bermain</button>
    </header>
    <GameCard>
      <RoomForm gameKey="exploding-cat" idPrefix="ec" kicker="Online Room" nameLabel="Nama" namePlaceholder="Nama panggilanmu" createHint="Edisi dan waktu diatur di lobi." errorClass="ec-error" createSettings={{ ...DEFAULT_SETTINGS }} />
    </GameCard>
    {rules && <RulesSheet gameName="Exploding Cat" quick={QUICK_RULES} sections={RULE_SECTIONS} onClose={() => setRules(false)} />}
  </main>;
}
