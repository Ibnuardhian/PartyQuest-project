/** Armageddon on screen. A charm shows its face only where the view (or the finished duel) names it. */

import { useState } from "react";
import { CARDS } from "../cards";
import type { Charm, PublicState } from "../engine/engine";
import { CardBack, CardFace } from "./card";
import { duelLine } from "./screen";

export type Duel = NonNullable<PublicState["lastDuel"]>;

interface Slot {
  name: string;
  /** Null lies face down. */
  face: Charm | null;
}

/** The two seats, actor first. `motion`: still in the middle, moving into place, or crossing over. */
export function DuelSlots({ slots, motion, flip }: { slots: [Slot, Slot]; motion: "wait" | "deal" | "swap" | null; flip?: boolean }) {
  return <div className={motion ? `ec-duel is-${motion}` : "ec-duel"}>
    {slots.map((slot, index) => <div key={index} className="ec-duel-slot">
      <span className="ec-duel-card">
        {slot.face && <CardFace type={slot.face} small />}
        {flip ? <span className="ec-back is-flipping" aria-hidden="true" /> : !slot.face && <CardBack />}
      </span>
      <b>{slot.name}</b>
      <span>{slot.face ? CARDS[slot.face].name : "Tertutup"}</span>
    </div>)}
  </div>;
}

/** Step 1, the actor only: both charms face up; tapping either one trades their places. */
export function DuelPlace({ target, busy, onPlace }: { target: string; busy: boolean; onPlace: (keep: Charm) => void }) {
  const [keep, setKeep] = useState<Charm>("gold-charm");
  const other: Charm = keep === "gold-charm" ? "burnt-charm" : "gold-charm";
  return <>
    <div className="ec-duel">
      {([["Di depanmu", keep], [`Untuk ${target}`, other]] as const).map(([label, charm], index) => <div key={index} className="ec-duel-slot">
        <CardFace type={charm} button={{ "aria-label": `${label}: ${CARDS[charm].name}. Ketuk untuk menukar tempat.`, onClick: () => setKeep(other) }} />
        <b>{label}</b>
      </div>)}
    </div>
    <button type="button" className="ec-button" disabled={busy} onClick={() => onPlace(keep)}>Letakkan tertutup</button>
  </>;
}

/** Everyone watches the swap (or not), then both charms turn face up. Click-through. */
export function DuelReveal({ duel, nameOf }: { duel: Duel; nameOf: (id: string) => string }) {
  const slot = (id: string): Slot => ({ name: nameOf(id), face: id === duel.goldHolderId ? "gold-charm" : "burnt-charm" });
  return <div className="ec-reveal" role="status">
    <DuelSlots slots={[slot(duel.actorId), slot(duel.targetId)]} motion={duel.swapped ? "swap" : null} flip />
    <p>{duelLine(duel, nameOf)}</p>
  </div>;
}
