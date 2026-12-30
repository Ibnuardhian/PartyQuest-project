/** Armageddon on screen. A charm shows its face only where the view (or the finished duel) names it. */

import { useState, type ReactNode } from "react";
import { CARDS } from "../cards";
import type { Charm, PublicState } from "../engine/engine";
import { CardBack, CardFace } from "./card";
import { withNames } from "./player-name";
import { duelLine } from "./screen";

export type Duel = NonNullable<PublicState["lastDuel"]>;

interface Slot {
  name: ReactNode;
  /** Null lies face down. */
  face: Charm | null;
}

/** The two seats, actor first. `motion`: still in the middle, moving into place, or crossing over. */
export function DuelSlots({ slots, motion, flip }: { slots: [Slot, Slot]; motion: "wait" | "deal" | "swap" | null; flip?: boolean }) {
  return <div className={motion ? `ec-duel is-${motion}` : "ec-duel"}>
    {slots.map((slot, index) => <div key={index} className="ec-duel-slot">
      <span className="ec-duel-card">
        {slot.face && <CardFace type={slot.face} small quiet />}
        {flip ? <span className="ec-back is-flipping" aria-hidden="true" /> : !slot.face && <CardBack />}
      </span>
      <b>{slot.name}</b>
      <span>{slot.face ? CARDS[slot.face].name : "Tertutup"}</span>
    </div>)}
  </div>;
}

/** Step 1, the actor only: both charms face up; tapping either one trades their places. */
export function DuelPlace({ target, shown, busy, onPlace }: { target: string; shown: ReactNode; busy: boolean; onPlace: (keep: Charm) => void }) {
  const [keep, setKeep] = useState<Charm>("gold-charm");
  const other: Charm = keep === "gold-charm" ? "burnt-charm" : "gold-charm";
  return <>
    <div className="ec-duel">
      {([["Di depanmu", keep, "Di depanmu"], [`Untuk ${target}`, other, <>Untuk {shown}</>]] as const).map(([label, charm, text], index) => <div key={index} className="ec-duel-slot">
        <CardFace type={charm} button={{ "aria-label": `${label}: ${CARDS[charm].name}. Ketuk untuk menukar tempat.`, onClick: () => setKeep(other) }} />
        <b>{text}</b>
      </div>)}
    </div>
    <button type="button" className="ec-button" disabled={busy} onClick={() => onPlace(keep)}>Letakkan tertutup</button>
  </>;
}

/** The one box an Armageddon is watched in, from the placing to the result: it floats over the top, so the table never grows. Click-through. */
export function DuelBox({ children, waiting, ...slots }: Parameters<typeof DuelSlots>[0] & { children: ReactNode; waiting?: boolean }) {
  return <div className={waiting ? "ec-reveal is-waiting" : "ec-reveal"} role="status">
    <DuelSlots {...slots} />
    <p>{children}</p>
  </div>;
}

/** Everyone watches the swap (or not), then both charms turn face up. */
export function DuelReveal({ duel, who }: { duel: Duel; who: (id: string) => ReactNode }) {
  const slot = (id: string): Slot => ({ name: who(id), face: id === duel.goldHolderId ? "gold-charm" : "burnt-charm" });
  return <DuelBox slots={[slot(duel.actorId), slot(duel.targetId)]} motion={duel.swapped ? "swap" : null} flip>{withNames((nameOf) => duelLine(duel, nameOf), who)}</DuelBox>;
}
